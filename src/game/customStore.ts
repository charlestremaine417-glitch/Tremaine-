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

export type CustomMoveStepAction =
  | 'projectile'
  | 'beam'
  | 'dash-forward'
  | 'teleport-behind'
  | 'explosion'
  | 'sky-bolt'
  | 'vortex-pull'
  | 'heal-self'
  | 'ring-wave'
  | 'spikes'
  | 'cross-slash';

export interface CustomMoveStep {
  id: string;
  delay: number; // 0..1.5s
  action: CustomMoveStepAction;
  color: string;
  accentColor: string;
  damage: number; // 0..120
  size: number; // 18..150
  speed: number; // 200..1400
  count: number; // 1..6
  knockbackX: number; // -450..750
  knockbackY: number; // -650..500
  homing: boolean;
  status: CustomMoveStatus;
}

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
  steps?: CustomMoveStep[];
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

export type CustomSureHitStepAction =
  | 'sky-slash'
  | 'cross-slash'
  | 'lightning-bolt'
  | 'beam-rain'
  | 'meteor-drop'
  | 'gravity-crush'
  | 'void-eye'
  | 'freeze-spike'
  | 'poison-cloud'
  | 'soul-drain'
  | 'healing-ring'
  | 'shockwave-ring'
  | 'flame-pillar'
  | 'domain-burst'
  | 'afterimage-slash';

export interface CustomSureHitStep {
  id: string;
  delay: number; // 0..1.6s after tick begins
  action: CustomSureHitStepAction;
  damage: number; // 0..35
  hits: number; // 1..5
  size: number; // 32..160
  color: string;
  accentColor: string;
  status: CustomSureHitStatus | 'none';
  callout: string;
}

export type SureHitDrawTool = 'brush' | 'line' | 'circle' | 'filled-circle' | 'eraser';

export interface CustomSureHitStroke {
  id: string;
  tool: Exclude<SureHitDrawTool, 'eraser'>;
  color: string;
  glowColor?: string;
  width: number; // 2..28
  points: Array<{ x: number; y: number }>; // normalized -1..1 relative to canvas center
}

export type CustomSureHitSpawnOrigin = 'target' | 'above' | 'below' | 'caster' | 'around';

export type CustomSureHitTeleportMode = 'none' | 'alternate' | 'behind' | 'front' | 'random';

export interface CustomHandDrawnSureHit {
  name: string;
  frames: CustomSureHitStroke[][]; // 1..4 hand-drawn frames
  spawnOrigin: CustomSureHitSpawnOrigin;
  velX: number; // -600..600 px/s
  velY: number; // -600..600 px/s
  spinSpeed: number; // -12..12 rad/s
  scaleStart: number; // 0.3..3.0
  scaleEnd: number; // 0.3..3.5
  duration: number; // 0.2..1.6s
  copies: number; // 1..6
  damage: number; // 0..35
  interval: number; // 0.12..2.0s
  hitstun: number; // 0.05..0.9s
  knockbackX: number; // -500..500
  knockbackY: number; // -600..500
  freezeSec: number; // 0..1.5
  burnSec: number; // 0..5
  poisonSec: number; // 0..5
  drainPct: number; // 0..100
  healCaster: number; // 0..30
  invertFlash: boolean;
  guardBreak: boolean;
  callout: string;
  teleportMode?: CustomSureHitTeleportMode;
  teleportDistance?: number; // 48..170 px
  teleportStrikeVisual?: boolean;
  untilKo?: boolean; // keep domain active nonstop until enemy dies
}

export interface CustomSureHitRecipe {
  form: CustomSureHitForm;
  hitsPerTick: number; // 1..5
  size: number; // 30..150
  color: string;
  accentColor: string;
  statuses: CustomSureHitStatus[];
  callout: string;
  customName?: string;
  steps?: CustomSureHitStep[];
  handDrawn?: CustomHandDrawnSureHit;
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

export const MOVE_STEP_ACTION_OPTIONS: Array<{
  value: CustomMoveStepAction;
  label: string;
  shortLabel: string;
  desc: string;
}> = [
  { value: 'projectile', label: 'Fire Projectile', shortLabel: 'Projectile', desc: 'Launch energy orbs toward your opponent' },
  { value: 'beam', label: 'Laser Beam', shortLabel: 'Beam', desc: 'Instant piercing beam across the arena' },
  { value: 'dash-forward', label: 'Dash Forward', shortLabel: 'Dash', desc: 'Blitz through the enemy and strike' },
  { value: 'teleport-behind', label: 'Teleport Behind', shortLabel: 'Teleport', desc: 'Blink behind your opponent and ambush' },
  { value: 'explosion', label: 'Explosion Blast', shortLabel: 'Explosion', desc: 'Huge detonation around the enemy or you' },
  { value: 'sky-bolt', label: 'Sky Bolt Drop', shortLabel: 'Sky Bolt', desc: 'Call lightning/pillars down from the sky' },
  { value: 'vortex-pull', label: 'Vortex Pull', shortLabel: 'Vortex', desc: 'Spawn a gravity field that pulls enemies in' },
  { value: 'cross-slash', label: 'Cross Slash', shortLabel: 'Cross Slash', desc: 'Carve wide multi-cut X slashes on target' },
  { value: 'ring-wave', label: 'Ring Shockwave', shortLabel: 'Ring Wave', desc: 'Expanding radial shockwave from your body' },
  { value: 'spikes', label: 'Ground Spikes', shortLabel: 'Spikes', desc: 'Erupt jagged spikes from beneath the target' },
  { value: 'heal-self', label: 'Heal / Power Burst', shortLabel: 'Heal Self', desc: 'Restore your HP and boost your speed' },
];

export function makeCustomMoveStep(
  action: CustomMoveStepAction,
  color = '#38BDF8',
  accentColor = '#FFFFFF',
  delay = 0
): CustomMoveStep {
  return {
    id: `step-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    delay: Math.max(0, Math.min(1.5, Number(delay.toFixed(2)))),
    action,
    color,
    accentColor,
    damage: action === 'heal-self' ? 24 : action === 'beam' ? 18 : action === 'explosion' ? 20 : 12,
    size: action === 'beam' ? 44 : action === 'explosion' ? 84 : action === 'ring-wave' ? 92 : 48,
    speed: action === 'projectile' ? 840 : action === 'sky-bolt' ? 920 : 720,
    count: action === 'cross-slash' ? 2 : action === 'spikes' ? 3 : 1,
    knockbackX: action === 'vortex-pull' ? -240 : action === 'explosion' ? 420 : 220,
    knockbackY: action === 'spikes' ? -460 : action === 'sky-bolt' ? -320 : -160,
    homing: false,
    status: action === 'vortex-pull' ? 'pull-in' : action === 'heal-self' ? 'speed-buff' : 'none',
  };
}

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

export const SURE_HIT_STEP_ACTION_OPTIONS: Array<{
  value: CustomSureHitStepAction;
  label: string;
  shortLabel: string;
  desc: string;
}> = [
  { value: 'sky-slash', label: 'Sky Slash Barrage', shortLabel: 'Sky Slash', desc: 'Rapid diagonal cuts slicing the target' },
  { value: 'cross-slash', label: 'Cross X-Slash', shortLabel: 'Cross Slash', desc: 'Giant intersecting spatial cuts' },
  { value: 'lightning-bolt', label: 'Lightning Bolt', shortLabel: 'Lightning', desc: 'Crashing bolts straight from the sky' },
  { value: 'beam-rain', label: 'Vertical Beam Rain', shortLabel: 'Beam Rain', desc: 'Piercing laser pillars from above' },
  { value: 'meteor-drop', label: 'Meteor Drop', shortLabel: 'Meteor', desc: 'Blazing meteors slamming the target' },
  { value: 'gravity-crush', label: 'Gravity Crush', shortLabel: 'Gravity', desc: 'Heavy dark ring pinning foe down' },
  { value: 'void-eye', label: 'Domain Void Eye', shortLabel: 'Void Eye', desc: 'Cursed gaze freezing & inverting target' },
  { value: 'freeze-spike', label: 'Crystal Ice Spikes', shortLabel: 'Ice Spikes', desc: 'Jagged frost spears erupting from floor' },
  { value: 'poison-cloud', label: 'Venom Bloom Cloud', shortLabel: 'Poison', desc: 'Toxic mist inflicting poison over time' },
  { value: 'soul-drain', label: 'Soul Drain Tether', shortLabel: 'Soul Drain', desc: 'Drains enemy HP directly into you' },
  { value: 'healing-ring', label: 'Sanctuary Heal Ring', shortLabel: 'Heal Ring', desc: 'Golden pulse restoring your HP' },
  { value: 'shockwave-ring', label: 'Crushing Shockwave', shortLabel: 'Shockwave', desc: 'Expanding radial ring blasting foe' },
  { value: 'flame-pillar', label: 'Flame Pillar', shortLabel: 'Flame Pillar', desc: 'Inferno column erupting below target' },
  { value: 'domain-burst', label: 'Domain Detonation', shortLabel: 'Burst', desc: 'Colossal point-blank explosion' },
  { value: 'afterimage-slash', label: 'Phantom Rush Cut', shortLabel: 'Phantom Cut', desc: 'High-speed horizontal slice streak' },
];

export function makeCustomSureHitStep(
  action: CustomSureHitStepAction,
  color = '#38BDF8',
  accentColor = '#FFFFFF',
  delay = 0
): CustomSureHitStep {
  return {
    id: `shstep-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    delay: Math.max(0, Math.min(1.6, Number(delay.toFixed(2)))),
    action,
    damage: action === 'healing-ring' ? 10 : action === 'domain-burst' ? 12 : action === 'meteor-drop' ? 10 : 6,
    hits: action === 'sky-slash' ? 3 : action === 'lightning-bolt' ? 2 : action === 'freeze-spike' ? 3 : 1,
    size: action === 'domain-burst' ? 110 : action === 'shockwave-ring' ? 104 : action === 'beam-rain' ? 76 : 74,
    color,
    accentColor,
    status:
      action === 'void-eye'
        ? 'freeze'
        : action === 'poison-cloud'
          ? 'poison'
          : action === 'flame-pillar'
            ? 'burn'
            : action === 'gravity-crush'
              ? 'gravity'
              : action === 'soul-drain'
                ? 'drain'
                : action === 'healing-ring'
                  ? 'auto-heal-caster'
                  : 'none',
    callout: '',
  };
}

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
  { id: 'zoro', label: 'Zoro (Three-Sword)' },
  { id: 'vegeta', label: 'Vegeta (Dragon Ball)' },
  { id: 'sasuke', label: 'Sasuke (Sharingan)' },
  { id: 'saitama', label: 'Saitama (One Punch)' },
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
    name: `Custom Move ${num}`,
    kind: 'slash-wave',
    damage: 0,
    cooldown: 5,
    range: 480,
    guardBreak: false,
    unblockable: false,
    color: '#38BDF8',
    accentColor: '#FFFFFF',
    summary: 'Empty custom move — add steps from scratch.',
    recipe: defaultMoveRecipe({
      enabled: true,
      delivery: 'projectile',
      shape: 'orb',
      hitCount: 1,
      speed: 820,
      size: 48,
      callout: '',
      steps: [],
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

export function defaultHandDrawnSureHit(): CustomHandDrawnSureHit {
  return {
    name: '',
    frames: [[]],
    spawnOrigin: 'target',
    velX: 0,
    velY: 0,
    spinSpeed: 0,
    scaleStart: 1.0,
    scaleEnd: 1.45,
    duration: 0.48,
    copies: 1,
    damage: 8,
    interval: 0.75,
    hitstun: 0.24,
    knockbackX: 0,
    knockbackY: 0,
    freezeSec: 0,
    burnSec: 0,
    poisonSec: 0,
    drainPct: 0,
    healCaster: 0,
    invertFlash: false,
    guardBreak: false,
    callout: '',
    teleportMode: 'none',
    teleportDistance: 72,
    teleportStrikeVisual: true,
    untilKo: false,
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
    handDrawn: defaultHandDrawnSureHit(),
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
      makeBlankCustomMove(1),
      makeBlankCustomMove(2),
      makeBlankCustomMove(3),
      makeBlankCustomMove(4),
    ],
    awakenedMoves: [
      makeBlankCustomMove(1),
      makeBlankCustomMove(2),
      makeBlankCustomMove(3),
      makeBlankCustomMove(4),
    ],
    superAwakenedMoves: [
      makeBlankCustomMove(1),
      makeBlankCustomMove(2),
      makeBlankCustomMove(3),
      makeBlankCustomMove(4),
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
  const steps = m.recipe?.steps ?? [];
  const hasSteps = steps.length > 0;
  const isBF = m.recipe?.enabled
    ? hasSteps
      ? steps.some((s) => s.status === 'black-flash-chain')
      : m.recipe.status === 'black-flash-chain'
    : m.kind === 'divergent-hit';
  const stepDmgSum = hasSteps
    ? steps.reduce((acc, s) => acc + (s.action === 'heal-self' ? 0 : Math.max(0, s.damage) * Math.max(1, s.count)), 0)
    : m.damage;
  return {
    key,
    id: `${idPrefix}-${key}`,
    name: m.name.trim() || `Custom Move ${key}`,
    cooldown: Math.max(1, Math.min(30, m.cooldown)),
    damage: hasSteps ? Math.max(1, Math.min(260, Math.round(stepDmgSum || 1))) : Math.max(0, Math.min(180, m.damage)),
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
    range: Math.max(80, Math.min(960, m.range)),
    kind: m.kind,
    color: hasSteps ? steps[0].color : m.color,
    accentColor: hasSteps ? steps[0].accentColor : m.accentColor,
    summary: hasSteps
      ? `${steps.length}-step custom move built from scratch.`
      : m.summary.trim() || 'Empty move — add steps in Build Studio.',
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
    return defaultMoveRecipe({
      ...m.recipe,
      enabled: true,
      steps: Array.isArray(m.recipe.steps) ? m.recipe.steps.map((s) => ({ ...s })) : undefined,
    });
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
      sureHit: {
        ...(def.domain.sureHit ?? defaultSureHitRecipe(domColor)),
        steps: Array.isArray(def.domain.sureHit?.steps) ? def.domain.sureHit.steps : [],
        handDrawn: def.domain.sureHit?.handDrawn
          ? {
              ...defaultHandDrawnSureHit(),
              ...def.domain.sureHit.handDrawn,
              frames:
                Array.isArray(def.domain.sureHit.handDrawn.frames) &&
                def.domain.sureHit.handDrawn.frames.length > 0
                  ? def.domain.sureHit.handDrawn.frames
                  : [[]],
            }
          : defaultHandDrawnSureHit(),
      },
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
