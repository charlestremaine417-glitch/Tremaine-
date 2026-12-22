import { CharacterId, MoveDefinition } from './types';

export interface CharacterFormDef {
  id: string;
  label: string;
  shortLabel: string;
  color: string;
  secondaryColor: string;
  glowColor: string;
  hairColor: string;
  outfitColor?: string;
  accentOutfitColor?: string;
  speedMult: number;
  damageMult: number;
  jumpMult?: number;
  regenPerSec?: number;
  callout: string;
  powerNote: string;
  moves: [MoveDefinition, MoveDefinition, MoveDefinition, MoveDefinition];
}

function fm(
  key: '1' | '2' | '3' | '4',
  id: string,
  name: string,
  kind: MoveDefinition['kind'],
  damage: number,
  cooldown: number,
  range: number,
  color: string,
  accentColor: string,
  summary: string,
  opts?: Partial<MoveDefinition>
): MoveDefinition {
  return {
    key,
    id,
    name,
    kind,
    damage,
    cooldown,
    guardBreak: opts?.guardBreak ?? false,
    unblockable: opts?.unblockable ?? false,
    holdable: opts?.holdable,
    targetHoming: opts?.targetHoming,
    tag: opts?.tag,
    hitstun: opts?.hitstun ?? 0.72,
    knockbackX: opts?.knockbackX ?? 380,
    knockbackY: opts?.knockbackY ?? -180,
    windup: opts?.windup ?? 0.1,
    duration: opts?.duration ?? 0.42,
    range,
    color,
    accentColor,
    summary,
  };
}

// ── SONIC: 7 CHAOS EMERALDS (each swaps colors, passive power, & full 4-move kit) ──
export const SONIC_EMERALDS: CharacterFormDef[] = [
  {
    id: 'emerald-green',
    label: 'Green Emerald',
    shortLabel: 'GREEN',
    color: '#10B981',
    secondaryColor: '#34D399',
    glowColor: 'rgba(16,185,129,0.68)',
    hairColor: '#10B981',
    speedMult: 1.24,
    damageMult: 1.0,
    jumpMult: 1.12,
    callout: 'CHAOS EMERALD: WIND SPEED!',
    powerNote: 'Max Speed & Jump',
    moves: [
      fm('1', 'em-g-dash', 'Emerald Spin Dash', 'blitz-tackle', 36, 5.2, 420, '#10B981', '#A7F3D0', 'Hyper-fast green spin dash tearing through guard.', { guardBreak: true, knockbackX: 480 }),
      fm('2', 'em-g-homing', 'Chaos Homing', 'target-slash', 34, 5.6, 520, '#34D399', '#FFFFFF', 'Blinks straight onto your target with emerald velocity.', { targetHoming: true }),
      fm('3', 'em-g-wind', 'Gale Tornado', 'slash-wave', 36, 6.2, 580, '#059669', '#D1FAE5', 'Launches a slicing emerald wind wave.', { knockbackY: -340 }),
      fm('4', 'em-g-warp', 'Chaos Control Strike', 'multi-strike', 44, 7.5, 420, '#10B981', '#FDE047', 'Warps around the foe landing rapid emerald hits!', { guardBreak: true }),
    ],
  },
  {
    id: 'emerald-red',
    label: 'Red Emerald',
    shortLabel: 'RED',
    color: '#EF4444',
    secondaryColor: '#F97316',
    glowColor: 'rgba(239,68,68,0.68)',
    hairColor: '#EF4444',
    speedMult: 1.06,
    damageMult: 1.26,
    callout: 'CHAOS EMERALD: BLAZE POWER!',
    powerNote: '+26% Damage & Guard Break',
    moves: [
      fm('1', 'em-r-flare', 'Chaos Flare Punch', 'divergent-hit', 46, 6.2, 300, '#EF4444', '#FDE047', 'Ignites a blazing red fist that shatters blocks!', { guardBreak: true, knockbackX: 580 }),
      fm('2', 'em-r-comet', 'Crimson Comet', 'blitz-tackle', 44, 6.5, 460, '#DC2626', '#FB923C', 'Rockets forward like a fireball smashing through defense.', { guardBreak: true, knockbackX: 600 }),
      fm('3', 'em-r-nova', 'Inferno Burst', 'supernova-burst', 52, 7.8, 360, '#F97316', '#FFFFFF', 'Detonates a roaring shockwave around Sonic!', { guardBreak: true, unblockable: true }),
      fm('4', 'em-r-meteor', 'Meteor Drop', 'meteor-drop', 56, 8.8, 560, '#EF4444', '#FEF08A', 'Calls a fiery crimson meteor straight onto the enemy!', { guardBreak: true }),
    ],
  },
  {
    id: 'emerald-blue',
    label: 'Blue Emerald',
    shortLabel: 'BLUE',
    color: '#2563EB',
    secondaryColor: '#38BDF8',
    glowColor: 'rgba(56,189,248,0.68)',
    hairColor: '#2563EB',
    speedMult: 1.16,
    damageMult: 1.06,
    jumpMult: 1.08,
    callout: 'CHAOS EMERALD: HYDRO CYCLONE!',
    powerNote: 'Balanced Rush & Wave Control',
    moves: [
      fm('1', 'em-b-wave', 'Sonic Wave', 'slash-wave', 38, 5.5, 620, '#38BDF8', '#E0F2FE', 'Hurls a razor-sharp aqua cyclone across the stage.'),
      fm('2', 'em-b-rush', 'Mach Speed Rush', 'rapid-rush', 40, 6.0, 320, '#2563EB', '#BAE6FD', 'Blurs forward with relentless cobalt afterimage kicks.'),
      fm('3', 'em-b-slam', 'Tidal Drop', 'ground-slam', 42, 6.8, 280, '#0284C7', '#FFFFFF', 'Slams straight down creating a pressurized water geyser!', { guardBreak: true, knockbackY: -360 }),
      fm('4', 'em-b-beam', 'Azure Hydro Beam', 'beam', 48, 8.0, 740, '#38BDF8', '#FFFFFF', 'Fires a piercing high-pressure cobalt energy beam.', { guardBreak: true }),
    ],
  },
  {
    id: 'emerald-yellow',
    label: 'Yellow Emerald',
    shortLabel: 'YELLOW',
    color: '#FACC15',
    secondaryColor: '#FDE047',
    glowColor: 'rgba(250,204,21,0.72)',
    hairColor: '#FACC15',
    speedMult: 1.2,
    damageMult: 1.16,
    callout: 'CHAOS EMERALD: THUNDER SURGE!',
    powerNote: 'Lightning Spears & High Speed',
    moves: [
      fm('1', 'em-y-spear', 'Chaos Spear', 'volley', 40, 5.4, 660, '#FACC15', '#FFFFFF', 'Fires crackling golden lightning spears across the arena.', { guardBreak: true }),
      fm('2', 'em-y-bolt', 'Thunder Sky Strike', 'sky-break', 44, 6.6, 560, '#FDE047', '#38BDF8', 'Drops a massive golden thunderbolt from the sky!', { guardBreak: true }),
      fm('3', 'em-y-blitz', 'Super Volt Dash', 'blitz-tackle', 42, 5.8, 480, '#EAB308', '#FFFFFF', 'Streaks through the stage wrapped in golden lightning.', { guardBreak: true }),
      fm('4', 'em-y-storm', 'Chaos Spark Storm', 'target-swarm', 50, 7.6, 600, '#FACC15', '#10B981', 'Locks orbiting lightning orbs around the rival!', { guardBreak: true }),
    ],
  },
  {
    id: 'emerald-cyan',
    label: 'Cyan Emerald',
    shortLabel: 'CYAN',
    color: '#06B6D4',
    secondaryColor: '#E0F2FE',
    glowColor: 'rgba(6,182,212,0.7)',
    hairColor: '#22D3EE',
    speedMult: 1.18,
    damageMult: 1.08,
    callout: 'CHAOS EMERALD: TIME FREEZE!',
    powerNote: 'Freeze & Teleport Combos',
    moves: [
      fm('1', 'em-c-freeze', 'Time Freeze', 'speech-freeze', 34, 7.2, 520, '#06B6D4', '#ECFEFF', 'Warps space to briefly freeze the enemy in place!', { guardBreak: true, unblockable: true }),
      fm('2', 'em-c-slash', 'Prism Cross Cut', 'radial-slashes', 40, 6.0, 320, '#22D3EE', '#FFFFFF', 'Slices twin icy-cyan space blades around Sonic.', { guardBreak: true }),
      fm('3', 'em-c-blink', 'Phase Ambush', 'target-slash', 38, 5.8, 540, '#67E8F9', '#FFFFFF', 'Phases out of sight and strikes directly behind the foe.', { targetHoming: true }),
      fm('4', 'em-c-beam', 'Cryo Chaos Ray', 'beam', 48, 7.8, 780, '#06B6D4', '#FFFFFF', 'Fires a chilling prism beam straight across the map.', { guardBreak: true }),
    ],
  },
  {
    id: 'emerald-purple',
    label: 'Purple Emerald',
    shortLabel: 'PURPLE',
    color: '#9333EA',
    secondaryColor: '#C084FC',
    glowColor: 'rgba(168,85,247,0.7)',
    hairColor: '#A855F7',
    speedMult: 1.1,
    damageMult: 1.2,
    callout: 'CHAOS EMERALD: GRAVITY VOID!',
    powerNote: 'Pull Vortex & Dark Blasts',
    moves: [
      fm('1', 'em-p-pull', 'Gravity Vortex', 'pull-orb', 34, 6.4, 520, '#9333EA', '#E9D5FF', 'Summons a swirling purple singularity pulling the foe in!', { knockbackX: -260 }),
      fm('2', 'em-p-yank', 'Void Tendril', 'target-pull', 36, 6.2, 560, '#7E22CE', '#F0ABFC', 'Yanks the opponent straight into close combo range.', { knockbackX: -280 }),
      fm('3', 'em-p-slash', 'Phantom World Slash', 'world-slash', 48, 8.2, 680, '#A855F7', '#09090B', 'Cleaves space with a dark purple Chaos wave!', { guardBreak: true, unblockable: true }),
      fm('4', 'em-p-crush', 'Shadow Crush', 'supernova-burst', 52, 8.4, 380, '#6B21A8', '#E9D5FF', 'Implodes gravity violently around Sonic.', { guardBreak: true }),
    ],
  },
  {
    id: 'emerald-white',
    label: 'White Emerald',
    shortLabel: 'WHITE',
    color: '#F8FAFC',
    secondaryColor: '#38BDF8',
    glowColor: 'rgba(248,250,252,0.78)',
    hairColor: '#F8FAFC',
    speedMult: 1.22,
    damageMult: 1.14,
    regenPerSec: 12,
    callout: 'CHAOS EMERALD: RADIANT LIGHT!',
    powerNote: 'HP Regen & Pure Light Beams',
    moves: [
      fm('1', 'em-w-aura', 'Sanctuary Aura', 'buff-surge', 30, 7.0, 280, '#F8FAFC', '#FDE047', 'Surges radiant light boosting speed and blasting foes back!'),
      fm('2', 'em-w-beam', 'Prism Light Beam', 'hold-beam', 50, 7.4, 820, '#F8FAFC', '#38BDF8', 'Hold to fire a blinding white Chaos laser across Shibuya!', { guardBreak: true, holdable: true, tag: 'HOLD' }),
      fm('3', 'em-w-ring', 'Halo Repel', 'repel-blast', 42, 6.4, 420, '#E2E8F0', '#FDE047', 'Blasts away enemies in an expanding radiant halo.', { guardBreak: true, knockbackX: 660 }),
      fm('4', 'em-w-star', 'Master Emerald Nova', 'supernova-burst', 56, 8.6, 480, '#FFFFFF', '#10B981', 'Unleashes pure radiant Chaos energy across the arena!', { guardBreak: true, unblockable: true }),
    ],
  },
];

// ── GOKU: FORMS SWITCHER (Base / SSJ / SSJ3 / SSB / Ultra Instinct) ──
export const GOKU_FORMS: CharacterFormDef[] = [
  {
    id: 'goku-base',
    label: 'Base',
    shortLabel: 'BASE',
    color: '#F97316',
    secondaryColor: '#38BDF8',
    glowColor: 'rgba(249,115,22,0.58)',
    hairColor: '#0F172A',
    outfitColor: '#EA580C',
    accentOutfitColor: '#1D4ED8',
    speedMult: 1.0,
    damageMult: 1.0,
    callout: 'GOKU · BASE FORM',
    powerNote: 'Classic Kamehameha & Kaioken',
    moves: [
      fm('1', 'gk-b-kaio', 'Kaioken Rush', 'rapid-rush', 34, 6.5, 250, '#EF4444', '#FDE047', 'Crimson speed flurry knocking enemies back.'),
      fm('2', 'gk-b-kame', 'Kamehameha', 'hold-beam', 42, 8.0, 760, '#38BDF8', '#E0F2FE', 'Hold to charge and blast an azure ki beam!', { guardBreak: true, holdable: true, tag: 'HOLD' }),
      fm('3', 'gk-b-volley', 'Ki Blast Volley', 'volley', 30, 6.8, 580, '#FACC15', '#FFFFFF', 'Launches rapid golden ki blasts across the lane.'),
      fm('4', 'gk-b-smash', 'Meteor Smash', 'uppercut-surge', 36, 7.2, 210, '#F97316', '#FEF08A', 'Launches the foe skyward with a rising punch!', { guardBreak: true, knockbackY: -470 }),
    ],
  },
  {
    id: 'goku-ssj',
    label: 'Super Saiyan',
    shortLabel: 'SSJ',
    color: '#FACC15',
    secondaryColor: '#FDE047',
    glowColor: 'rgba(250,204,21,0.72)',
    hairColor: '#FACC15',
    outfitColor: '#EA580C',
    accentOutfitColor: '#1D4ED8',
    speedMult: 1.12,
    damageMult: 1.16,
    callout: 'SUPER SAIYAN!',
    powerNote: 'Golden Ki & Dragon Fist',
    moves: [
      fm('1', 'gk-s1-ikame', 'Instant Kamehameha', 'beam', 52, 6.5, 820, '#38BDF8', '#FDE047', 'Golden-edged Kamehameha blasting straight through block!', { guardBreak: true }),
      fm('2', 'gk-s1-dfist', 'Dragon Fist', 'blitz-tackle', 54, 7.0, 360, '#FACC15', '#FFFFFF', 'Soars forward shrouded in golden dragon ki!', { guardBreak: true }),
      fm('3', 'gk-s1-storm', 'Super Ki Storm', 'target-swarm', 44, 6.4, 620, '#FACC15', '#38BDF8', 'Surrounds the foe with homing golden energy spheres.', { guardBreak: true }),
      fm('4', 'gk-s1-bomb', 'Spirit Bomb', 'meteor-drop', 66, 10.5, 720, '#38BDF8', '#FFFFFF', 'Drops a massive Genki Dama crushing the whole stage!', { guardBreak: true, unblockable: true }),
    ],
  },
  {
    id: 'goku-ssj3',
    label: 'Super Saiyan 3',
    shortLabel: 'SSJ3',
    color: '#F59E0B',
    secondaryColor: '#FEF08A',
    glowColor: 'rgba(245,158,11,0.75)',
    hairColor: '#FDE047',
    outfitColor: '#F59E0B',
    accentOutfitColor: '#1E3A8A',
    speedMult: 1.18,
    damageMult: 1.24,
    callout: 'SUPER SAIYAN THREE!',
    powerNote: 'Shockwave Roar & Heavy Strikes',
    moves: [
      fm('1', 'gk-s3-roar', 'Ki Roar Burst', 'repel-blast', 48, 6.4, 420, '#FDE047', '#FFFFFF', 'Earth-shaking golden aura blast shattering guard!', { guardBreak: true, knockbackX: 660 }),
      fm('2', 'gk-s3-twin', 'Twin Dragon Rush', 'combo-rush', 52, 6.6, 360, '#F59E0B', '#FEF08A', 'Relentless golden punch blitz tearing through blocks!', { guardBreak: true }),
      fm('3', 'gk-s3-kame', 'Super Kamehameha', 'hold-beam', 60, 7.6, 840, '#FACC15', '#38BDF8', 'Overcharged golden-cyan Kamehameha!', { guardBreak: true, unblockable: true, holdable: true, tag: 'HOLD' }),
      fm('4', 'gk-s3-wrath', 'Dragon Wrath', 'sky-break', 62, 9.2, 620, '#F59E0B', '#FFFFFF', 'Calls a towering pillar of golden Saiyan wrath!', { guardBreak: true, unblockable: true }),
    ],
  },
  {
    id: 'goku-ssb',
    label: 'Super Saiyan Blue',
    shortLabel: 'BLUE',
    color: '#0EA5E9',
    secondaryColor: '#38BDF8',
    glowColor: 'rgba(14,165,233,0.75)',
    hairColor: '#0EA5E9',
    outfitColor: '#EA580C',
    accentOutfitColor: '#0369A1',
    speedMult: 1.22,
    damageMult: 1.28,
    callout: 'SUPER SAIYAN BLUE!',
    powerNote: 'Divine Ki & Kaioken x20',
    moves: [
      fm('1', 'gk-sb-rush', 'Blue Kaioken Blitz', 'rapid-rush', 52, 5.8, 360, '#EF4444', '#38BDF8', 'Blazing crimson-blue divine speed combo!', { guardBreak: true }),
      fm('2', 'gk-sb-kame', 'God Kamehameha', 'beam', 60, 6.8, 860, '#0EA5E9', '#FFFFFF', 'Compressed divine azure ki beam cutting across the sky!', { guardBreak: true, unblockable: true }),
      fm('3', 'gk-sb-flash', 'Divine Ki Vortex', 'pull-orb', 44, 6.6, 560, '#38BDF8', '#E0F2FE', 'Pulls the enemy inside a swirling cyan energy sphere.', { knockbackX: -240 }),
      fm('4', 'gk-sb-nova', 'Kaioken x20 Burst', 'supernova-burst', 68, 9.0, 480, '#0EA5E9', '#EF4444', 'Erupts in dual red-and-blue divine god aura!', { guardBreak: true, unblockable: true }),
    ],
  },
  {
    id: 'goku-ui',
    label: 'Ultra Instinct',
    shortLabel: 'UI',
    color: '#E2E8F0',
    secondaryColor: '#38BDF8',
    glowColor: 'rgba(226,232,240,0.82)',
    hairColor: '#F8FAFC',
    outfitColor: '#1E293B',
    accentOutfitColor: '#38BDF8',
    speedMult: 1.28,
    damageMult: 1.32,
    regenPerSec: 10,
    callout: 'ULTRA INSTINCT!',
    powerNote: 'Auto Counter & Silver Kamehameha',
    moves: [
      fm('1', 'gk-ui-dodge', 'Autonomous Counter', 'counter', 54, 5.2, 290, '#E0F2FE', '#38BDF8', 'Dodges effortlessly and strikes with blinding silver force!', { guardBreak: true }),
      fm('2', 'gk-ui-rush', 'Silver Fist Barrage', 'multi-strike', 56, 5.8, 420, '#F8FAFC', '#38BDF8', 'Invisible rapid strikes hitting faster than sight!', { guardBreak: true }),
      fm('3', 'gk-ui-orb', 'Galaxy Ki Storm', 'target-swarm', 54, 6.0, 620, '#E0F2FE', '#A855F7', 'Surrounds the rival with shimmering cosmic ki spheres.', { guardBreak: true }),
      fm('4', 'gk-ui-beam', 'Supreme Kamehameha', 'hold-beam', 74, 8.6, 900, '#FFFFFF', '#38BDF8', 'Blinding Ultra Instinct beam across the entire arena!', { guardBreak: true, unblockable: true, holdable: true, tag: 'HOLD' }),
    ],
  },
];

// ── TANJIRO: FORMS SWITCHER (Water / Hinokami / Mark / 13th Form) ──
export const TANJIRO_FORMS: CharacterFormDef[] = [
  {
    id: 'tanjiro-water',
    label: 'Water Breathing',
    shortLabel: 'WATER',
    color: '#06B6D4',
    secondaryColor: '#0EA5E9',
    glowColor: 'rgba(6,182,212,0.62)',
    hairColor: '#7F1D1D',
    outfitColor: '#059669',
    accentOutfitColor: '#09090B',
    speedMult: 1.04,
    damageMult: 1.0,
    callout: 'WATER BREATHING!',
    powerNote: 'Fluid Flowing Blade Combos',
    moves: [
      fm('1', 'tj-w-slash', 'Water Surface Slash', 'slash-wave', 32, 5.8, 460, '#06B6D4', '#E0F2FE', 'First Form: crisp turquoise arc slicing across the lane.'),
      fm('2', 'tj-w-whirl', 'Whirlpool', 'radial-slashes', 36, 6.8, 280, '#0EA5E9', '#FFFFFF', 'Sixth Form: twisting torrential slashes around Tanjiro.', { guardBreak: true }),
      fm('3', 'tj-w-flux', 'Constant Flux', 'combo-rush', 38, 7.2, 320, '#22D3EE', '#BAE6FD', 'Tenth Form: continuous dragon-like water sword rush!'),
      fm('4', 'tj-w-basin', 'Waterfall Basin', 'ground-slam', 38, 7.0, 260, '#0284C7', '#E0F2FE', 'Eighth Form: overhead crashing blade splitting the ground!', { guardBreak: true, knockbackY: 380 }),
    ],
  },
  {
    id: 'tanjiro-sun',
    label: 'Hinokami Kagura',
    shortLabel: 'SUN',
    color: '#F97316',
    secondaryColor: '#FDE047',
    glowColor: 'rgba(249,115,22,0.72)',
    hairColor: '#991B1B',
    outfitColor: '#059669',
    accentOutfitColor: '#F97316',
    speedMult: 1.12,
    damageMult: 1.18,
    callout: 'HINOKAMI KAGURA!',
    powerNote: 'Blazing Solar Fire Cuts',
    moves: [
      fm('1', 'tj-s-dance', 'Dance of the Fire God', 'slash-wave', 46, 5.8, 540, '#F97316', '#FEF08A', 'Scorching scarlet-gold arc burning straight through block!', { guardBreak: true }),
      fm('2', 'tj-s-sky', 'Clear Blue Sky', 'radial-slashes', 48, 6.4, 320, '#EF4444', '#FDE047', '360-degree spinning ring of blazing solar flame cuts!', { guardBreak: true, knockbackY: -340 }),
      fm('3', 'tj-s-raging', 'Raging Sun', 'rapid-rush', 50, 6.8, 380, '#F59E0B', '#DC2626', 'Twin scorching solar slashes chained relentlessly.', { guardBreak: true }),
      fm('4', 'tj-s-wheel', 'Solar Fire Wheel', 'blitz-tackle', 52, 7.2, 420, '#EA580C', '#FEF08A', 'Vaults in a blazing flaming arc cleaving the foe!', { guardBreak: true }),
    ],
  },
  {
    id: 'tanjiro-mark',
    label: 'Demon Slayer Mark',
    shortLabel: 'MARK',
    color: '#EF4444',
    secondaryColor: '#F59E0B',
    glowColor: 'rgba(239,68,68,0.74)',
    hairColor: '#B91C1C',
    outfitColor: '#18181B',
    accentOutfitColor: '#EF4444',
    speedMult: 1.24,
    damageMult: 1.24,
    callout: 'DEMON SLAYER MARK AWAKENED!',
    powerNote: 'Extreme Speed & Crimson Cuts',
    moves: [
      fm('1', 'tj-m-fake', 'Fake Rainbow', 'target-slash', 48, 5.2, 520, '#EF4444', '#FDE047', 'Blazing high-speed dodge leaving fiery afterimages behind!', { targetHoming: true, guardBreak: true }),
      fm('2', 'tj-m-thrust', 'Sunflower Thrust', 'beam', 52, 6.4, 680, '#F97316', '#FFFFFF', 'Piercing crimson solar lance cutting straight through guard!', { guardBreak: true }),
      fm('3', 'tj-m-bones', 'Burning Bones Summer Sun', 'slash-wave', 54, 6.4, 580, '#DC2626', '#FEF08A', 'Sweeping vertical wall of incandescent fire.', { guardBreak: true }),
      fm('4', 'tj-m-halo', 'Solar Halo Dragon', 'multi-strike', 58, 7.4, 480, '#EF4444', '#FDE047', 'Flaming dragon sweeps across multiple targets rapidly!', { guardBreak: true, unblockable: true }),
    ],
  },
  {
    id: 'tanjiro-13th',
    label: '13th Form: Dawn',
    shortLabel: 'DAWN',
    color: '#FDE047',
    secondaryColor: '#F97316',
    glowColor: 'rgba(253,224,71,0.8)',
    hairColor: '#DC2626',
    outfitColor: '#059669',
    accentOutfitColor: '#FDE047',
    speedMult: 1.28,
    damageMult: 1.32,
    regenPerSec: 8,
    callout: 'THIRTEENTH FORM: DAWN!',
    powerNote: 'Unstoppable Sun & Water Mastery',
    moves: [
      fm('1', 'tj-13-twin', 'Water & Sun Twin Form', 'combo-rush', 54, 5.4, 380, '#06B6D4', '#F97316', 'Chains turquoise water and blazing gold sun slashes!', { guardBreak: true }),
      fm('2', 'tj-13-cross', 'Crimson Dawn Cross', 'radial-slashes', 56, 6.0, 380, '#F97316', '#FFFFFF', 'Massive X-slash igniting the horizon in gold flame!', { guardBreak: true }),
      fm('3', 'tj-13-pillar', 'Sunrise Pillar', 'sky-break', 60, 7.2, 620, '#FDE047', '#EF4444', 'Calls down a towering column of pure dawn fire!', { guardBreak: true }),
      fm('4', 'tj-13-exec', 'Thirteenth Form', 'world-slash', 72, 8.6, 860, '#F97316', '#FFFFFF', 'Links every Sun Breathing form into one dawn execution!', { guardBreak: true, unblockable: true }),
    ],
  },
];

export function getCharacterForms(charId: CharacterId): CharacterFormDef[] | null {
  if (charId === 'sonic') return SONIC_EMERALDS;
  if (charId === 'goku') return GOKU_FORMS;
  if (charId === 'tanjiro') return TANJIRO_FORMS;
  return null;
}

export function getFormLabelTitle(charId: CharacterId): string {
  if (charId === 'sonic') return 'EMERALDS';
  return 'FORMS';
}
