import { CHARACTERS } from './characters';
import { SuperUltConfig, SuperUltStyle } from './superUltimates';
import { CharacterConfig, CharacterId, MoveDefinition, MoveKind } from './types';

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
  x: number; // 0..1280 arena coordinates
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
  maxHp: number; // Raw base HP before engine 2.95x scaling (170 - 340 -> ~500 - 1000 HP)
  moveSpeed: number;
  m1Damage: number;
  specialName: string;
  specialCooldown: number;
  specialSummary: string;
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

export const MOVE_KIND_OPTIONS: Array<{ value: MoveKind; label: string; desc: string }> = [
  { value: 'beam', label: 'Energy Beam', desc: 'High-speed piercing ray across the stage' },
  { value: 'slash-wave', label: 'Slash Wave', desc: 'Flying crescent blade projectile' },
  { value: 'world-slash', label: 'World Slash', desc: 'Unblockable spatial bisecting cut' },
  { value: 'divergent-hit', label: 'Black Flash Strike', desc: 'Close hit with chained Black Flash follow-ups' },
  { value: 'pull-orb', label: 'Gravity Pull Orb', desc: 'Draws the opponent into a vortex' },
  { value: 'repel-blast', label: 'Shockwave Blast', desc: 'Explosive knockback burst' },
  { value: 'rapid-rush', label: 'Rapid Rush', desc: 'High-speed dash combo flurry' },
  { value: 'combo-rush', label: 'Combo Rush', desc: 'Multi-hit barrage forward' },
  { value: 'launcher-kick', label: 'Launcher Kick', desc: 'Sends foe airborne for air combos' },
  { value: 'uppercut-surge', label: 'Uppercut Surge', desc: 'Rising pillar uppercut' },
  { value: 'ground-slam', label: 'Ground Slam', desc: 'Seismic shockwave slam' },
  { value: 'meteor-drop', label: 'Meteor Drop', desc: 'Calls a flaming meteor onto the foe' },
  { value: 'supernova-burst', label: 'Supernova Burst', desc: 'Massive radial energy explosion' },
  { value: 'radial-slashes', label: 'Radial Slashes', desc: '360-degree spinning blade storm' },
  { value: 'fuga-arrow', label: 'Flame Arrow', desc: 'Long-range blazing lance arrow' },
  { value: 'volley', label: 'Energy Volley', desc: 'Spread of rapid projectiles' },
  { value: 'target-swarm', label: 'Homing Swarm', desc: 'Locks on and swarms the enemy' },
  { value: 'speech-freeze', label: 'Freeze Command', desc: 'Stops enemy in place briefly' },
  { value: 'counter', label: 'Parry Counter', desc: 'Stance that punishes incoming hits' },
  { value: 'blitz-tackle', label: 'Blitz Tackle', desc: 'Armored rush straight through enemy' },
  { value: 'sky-break', label: 'Sky Break', desc: 'Cracks the air with an unblockable cleave' },
  { value: 'buff-surge', label: 'Power Surge', desc: 'Short aura burst that buffs speed and damage' },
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
  { value: 'slash-barrage', label: 'Slash Barrage', desc: 'Rapid unblockable blade cuts every tick' },
  { value: 'void-freeze', label: 'Void Freeze', desc: 'Locks enemy in place and deals psychic damage' },
  { value: 'meteor-rain', label: 'Meteor Rain', desc: 'Drops exploding meteors right onto the foe' },
  { value: 'lightning-strike', label: 'Lightning Strike', desc: 'Strikes with high-voltage bolts & stun' },
  { value: 'soul-drain', label: 'Soul Drain', desc: 'Steals enemy HP and heals you every tick' },
  { value: 'gravity-crush', label: 'Gravity Crush', desc: 'Pins enemy to the ground with heavy shockwaves' },
  { value: 'poison-bloom', label: 'Venom Bloom', desc: 'Applies ticking cursed poison damage' },
  { value: 'heal-aura', label: 'Healing Sanctuary', desc: 'Restores your HP and boosts speed inside' },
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
  { id: 'gojo', label: 'Gojo (Agile / Orb)' },
  { id: 'yuji', label: 'Yuji (Brawler / Black Flash)' },
  { id: 'sukuna', label: 'Sukuna (Slasher / Shrine)' },
  { id: 'yuta', label: 'Yuta (Blade / Copy)' },
  { id: 'megumi', label: 'Megumi (Shadow / Summon)' },
  { id: 'kashimo', label: 'Kashimo (Lightning)' },
  { id: 'hakari', label: 'Hakari (Heavy Brawler)' },
  { id: 'toji', label: 'Toji (Speed / Weapons)' },
];

export function makeDefaultCustomCharacter(name = 'New Sorcerer'): CustomCharacterDef {
  const uid = `custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  return {
    id: uid,
    name,
    title: 'Special Grade Creator',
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
    specialName: 'Phantom Step',
    specialCooldown: 7,
    specialSummary: 'Teleports behind the opponent in a burst of cursed energy.',
    awakeningName: 'Apex State',
    awakeningTitle: 'DOMAIN EXPANSION: ASTRAL SANCTUM',
    awakeningDuration: 22,
    awakeningColor: '#38BDF8',
    baseMoves: [
      {
        name: 'Crescent Cleave',
        kind: 'slash-wave',
        damage: 24,
        cooldown: 6,
        range: 340,
        guardBreak: false,
        unblockable: false,
        color: '#38BDF8',
        accentColor: '#FFFFFF',
        summary: 'Launches a sharp cursed blade wave forward.',
      },
      {
        name: 'Vortex Pull',
        kind: 'pull-orb',
        damage: 20,
        cooldown: 8,
        range: 320,
        guardBreak: false,
        unblockable: false,
        color: '#6366F1',
        accentColor: '#A5B4FC',
        summary: 'Draws the enemy into close range for a combo.',
      },
      {
        name: 'Rupture Flash',
        kind: 'divergent-hit',
        damage: 26,
        cooldown: 9,
        range: 145,
        guardBreak: true,
        unblockable: false,
        color: '#F43F5E',
        accentColor: '#09090B',
        summary: 'Strike then press 3 again to trigger chained Black Flashes.',
      },
      {
        name: 'Skybreaker Kick',
        kind: 'launcher-kick',
        damage: 22,
        cooldown: 7,
        range: 150,
        guardBreak: false,
        unblockable: false,
        color: '#0EA5E9',
        accentColor: '#E0F2FE',
        summary: 'Launches the enemy upward to extend air combos.',
      },
    ],
    awakenedMoves: [
      {
        name: 'Starlight Beam',
        kind: 'beam',
        damage: 42,
        cooldown: 9,
        range: 640,
        guardBreak: true,
        unblockable: false,
        color: '#38BDF8',
        accentColor: '#FFFFFF',
        summary: 'Fires a piercing beam across the entire arena.',
      },
      {
        name: 'Astral Rush',
        kind: 'combo-rush',
        damage: 38,
        cooldown: 8,
        range: 200,
        guardBreak: false,
        unblockable: false,
        color: '#818CF8',
        accentColor: '#E0E7FF',
        summary: 'Unleashes a blinding barrage of awakened strikes.',
      },
      {
        name: 'Horizon Cut',
        kind: 'world-slash',
        damage: 48,
        cooldown: 11,
        range: 460,
        guardBreak: true,
        unblockable: true,
        color: '#F43F5E',
        accentColor: '#FFFFFF',
        summary: 'Unblockable slash that tears straight through space.',
      },
      {
        name: 'Meteor Fall',
        kind: 'meteor-drop',
        damage: 44,
        cooldown: 12,
        range: 420,
        guardBreak: true,
        unblockable: false,
        color: '#F59E0B',
        accentColor: '#FEF08A',
        summary: 'Drops a blazing star right onto the target.',
      },
    ],
    superAwakenedMoves: [
      {
        name: 'Supernova Sphere',
        kind: 'supernova-burst',
        damage: 62,
        cooldown: 10,
        range: 360,
        guardBreak: true,
        unblockable: true,
        color: '#A855F7',
        accentColor: '#38BDF8',
        summary: 'Detonates a blinding supernova around you.',
      },
      {
        name: 'Eclipse Bisect',
        kind: 'world-slash',
        damage: 66,
        cooldown: 11,
        range: 560,
        guardBreak: true,
        unblockable: true,
        color: '#EF4444',
        accentColor: '#FFFFFF',
        summary: 'Full-width unblockable eclipse slash.',
      },
      {
        name: 'Storm Finale',
        kind: 'radial-slashes',
        damage: 58,
        cooldown: 9,
        range: 280,
        guardBreak: true,
        unblockable: false,
        color: '#38BDF8',
        accentColor: '#FFFFFF',
        summary: 'Shreds everything nearby in a ring of blades.',
      },
      {
        name: 'Absolute Zero Stop',
        kind: 'speech-freeze',
        damage: 52,
        cooldown: 13,
        range: 520,
        guardBreak: true,
        unblockable: true,
        color: '#22D3EE',
        accentColor: '#ECFEFF',
        summary: 'Stops the opponent cold and cracks their guard.',
      },
    ],
    superUlt: {
      title: 'ASTRAL APOCALYPSE',
      castName: 'Starfall Erasure',
      style: 'purple-nuke',
      damage: 155,
      color: '#A855F7',
      accentColor: '#38BDF8',
      summary: 'Calls down an arena-shattering burst of pure astral energy.',
    },
    domain: {
      enabled: true,
      name: 'ASTRAL SANCTUM',
      color: '#38BDF8',
      hasBarrier: true,
      visual: 'void',
      sureHitType: 'lightning-strike',
      sureHitDamage: 6,
      sureHitInterval: 0.75,
      sureHitCallout: 'SURE-HIT: ASTRAL BOLT!',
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
  const voidRonin = makeDefaultCustomCharacter('Void Ronin');
  voidRonin.id = 'preset-void-ronin';
  voidRonin.title = 'Unbound Blade';
  voidRonin.baseTemplateId = 'yuta';
  voidRonin.primaryColor = '#A855F7';
  voidRonin.secondaryColor = '#EC4899';
  voidRonin.glowColor = '#C084FC';
  voidRonin.hairColor = '#0F172A';
  voidRonin.outfitColor = '#1E1B4B';
  voidRonin.accentOutfitColor = '#F472B6';
  voidRonin.domain = {
    enabled: true,
    name: 'ECLIPSE OF A THOUSAND BLADES',
    color: '#A855F7',
    hasBarrier: true,
    visual: 'katanas',
    sureHitType: 'slash-barrage',
    sureHitDamage: 5,
    sureHitInterval: 0.48,
    sureHitCallout: 'VOID SLASH!',
  };

  const solarEmperor = makeDefaultCustomCharacter('Solar Emperor');
  solarEmperor.id = 'preset-solar-emperor';
  solarEmperor.title = 'Heavens Above';
  solarEmperor.baseTemplateId = 'sukuna';
  solarEmperor.primaryColor = '#F59E0B';
  solarEmperor.secondaryColor = '#EF4444';
  solarEmperor.glowColor = '#FBBF24';
  solarEmperor.hairColor = '#FEF08A';
  solarEmperor.outfitColor = '#450A0A';
  solarEmperor.accentOutfitColor = '#FDE047';
  solarEmperor.maxHp = 290;
  solarEmperor.awakeningColor = '#F59E0B';
  solarEmperor.awakeningTitle = 'DOMAIN EXPANSION: CORONA FURNACE';
  solarEmperor.superUlt = {
    title: 'SUPERMASSIVE FLARE',
    castName: 'Solar Extinction',
    style: 'meteor-hell',
    damage: 162,
    color: '#F97316',
    accentColor: '#FEF08A',
    summary: 'Rains burning stars across the entire battlefield.',
  };
  solarEmperor.domain = {
    enabled: true,
    name: 'CORONA FURNACE',
    color: '#F97316',
    hasBarrier: false,
    visual: 'volcano',
    sureHitType: 'meteor-rain',
    sureHitDamage: 8,
    sureHitInterval: 0.85,
    sureHitCallout: 'SOLAR DROP!',
  };

  return [voidRonin, solarEmperor];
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
  const isBlackFlash = m.kind === 'divergent-hit';
  return {
    key,
    id: `${idPrefix}-${key}`,
    name: m.name.trim() || `Skill ${key}`,
    cooldown: Math.max(1, Math.min(30, m.cooldown)),
    damage: Math.max(1, Math.min(180, m.damage)),
    guardBreak: m.guardBreak,
    unblockable: m.unblockable,
    holdable: m.holdable,
    useTwice: isBlackFlash ? true : undefined,
    maxUses: isBlackFlash ? 5 : undefined,
    tag: isBlackFlash ? 'USE 4X' : m.holdable ? 'HOLD' : undefined,
    hitstun: m.guardBreak ? 0.55 : 0.42,
    knockbackX: m.kind === 'pull-orb' ? -220 : 320,
    knockbackY: m.kind === 'launcher-kick' || m.kind === 'uppercut-surge' ? -520 : -220,
    windup: 0.08,
    duration: m.kind === 'beam' || m.kind === 'combo-rush' || m.kind === 'rapid-rush' ? 0.65 : 0.48,
    range: Math.max(80, Math.min(720, m.range)),
    kind: m.kind,
    color: m.color,
    accentColor: m.accentColor,
    summary: m.summary.trim() || 'Custom forged technique.',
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
    awakeningDuration: Math.max(10, Math.min(45, def.awakeningDuration)),
    awakeningColor: def.domain.enabled ? def.domain.color : def.awakeningColor,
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

export function loadCustomFighters(): CustomCharacterDef[] {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_FIGHTERS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomFighters(list: CustomCharacterDef[]): void {
  try {
    localStorage.setItem(STORAGE_CUSTOM_FIGHTERS, JSON.stringify(list));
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
