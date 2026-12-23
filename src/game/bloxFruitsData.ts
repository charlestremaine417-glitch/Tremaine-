// Complete data catalog for the 3D Blox Fruits mode
// Includes exact sprite-sheet coordinates from /assets/aistudio/IMG_0710_052ea21e.jpeg (1822x804, 11 cols x 5 rows)
// plus Swords, Fighting Styles, Accessories, Haki/Instinct, Mastery, Bounty, Sea Beasts, Dealer Stock & Codes.

export type FruitRarity = 'Common' | 'Uncommon' | 'Rare' | 'Legendary' | 'Mythical';

export type FruitSkillKind =
  | 'projectile'
  | 'beam'
  | 'nova'
  | 'sky-drop'
  | 'dash-strike'
  | 'tornado'
  | 'transform'
  | 'meteor-rain'
  | 'freeze-dome'
  | 'teleport-strike';

export type FruitMotif =
  | 'dragon'
  | 'kitsune'
  | 'beast'
  | 'buddha'
  | 'cloud'
  | 'dough'
  | 'portal'
  | 'star'
  | 'lava'
  | 'paw'
  | 'lightning'
  | 'split'
  | 'skull'
  | 'crystal'
  | 'speaker'
  | 'wing'
  | 'rubik'
  | 'heart'
  | 'web'
  | 'ghost'
  | 'bomb'
  | 'flame'
  | 'smoke'
  | 'blade'
  | 'spring';

export interface BloxFruitSkill {
  key: 'Z' | 'X' | 'C' | 'V';
  name: string;
  kind: FruitSkillKind;
  damage: number;
  energy: number;
  cooldown: number;
  range: number;
  radius: number;
  color: string;
  accent: string;
  desc: string;
}

export interface BloxFruitDef {
  id: string;
  name: string;
  rarity: FruitRarity;
  tierRow: 1 | 2 | 3 | 4 | 5;
  spriteRow: 0 | 1 | 2 | 3 | 4;
  spriteCol: number; // 0..10 inside the 11-column Blox Fruits tier-list sheet
  type: 'Natural' | 'Elemental' | 'Beast';
  color: string;
  accent: string;
  glow: string;
  stemColor: string;
  motif: FruitMotif;
  value: number;
  stockPrice: number; // playable Beli shop price for Dealer Stock
  weight: number;
  elementalDodge?: boolean;
  useProceduralArt?: boolean;
  iconSymbol?: string;
  skills: [BloxFruitSkill, BloxFruitSkill, BloxFruitSkill, BloxFruitSkill];
}

export interface SwordDef {
  id: string;
  name: string;
  rarity: FruitRarity;
  price: number;
  damageBonus: number;
  rangeBonus: number;
  bladeColor: string;
  guardColor: string;
  dual?: boolean;
  length: number;
  desc: string;
}

export interface FightingStyleDef {
  id: string;
  name: string;
  price: number;
  damageMult: number;
  speedMult: number;
  color: string;
  accent: string;
  desc: string;
}

export interface AccessoryDef {
  id: string;
  name: string;
  price: number;
  color: string;
  accent: string;
  slot: 'cape' | 'glasses' | 'hat';
  hpBonus: number;
  dmgMult: number;
  speedMult: number;
  desc: string;
}

export type RaceId =
  | 'human'
  | 'shark'
  | 'angel'
  | 'rabbit'
  | 'cyborg'
  | 'ghoul'
  | 'draco'
  | 'oni'
  | 'leviathan'
  | 'celestial'
  | 'vampire'
  | 'titan';

export interface RaceDef {
  id: RaceId;
  name: string;
  rarity: 'Common' | 'Rare' | 'Legendary';
  weight: number;
  color: string;
  accent: string;
  buffs: string;
  speedMult: number;
  jumpMult: number;
  damageMult: number;
  defenseMult: number;
  swimImmune: boolean;
  lifesteal: number;
  energyRegenMult: number;
  maxAirJumps: number;
}

export type IslandTheme =
  | 'starter'
  | 'jungle'
  | 'pirate'
  | 'desert'
  | 'frozen'
  | 'marine'
  | 'sky'
  | 'magma'
  | 'colosseum'
  | 'fountain';

export interface IslandEnemyDef {
  id: string;
  name: string;
  level: number;
  hp: number;
  damage: number;
  xp: number;
  beli: number;
  bounty: number;
  isBoss?: boolean;
  bodyColor: string;
  accentColor: string;
  scale: number;
  count: number;
}

export interface IslandDef {
  id: string;
  name: string;
  theme: IslandTheme;
  sea?: 1 | 2 | 3;
  x: number;
  z: number;
  y: number;
  radius: number;
  levelRange: string;
  recommendedLevel: number;
  groundColor: string;
  beachColor: string;
  cliffColor: string;
  accentColor: string;
  dockAngle: number;
  hasFruitDealer?: boolean;
  hasBoatDealer?: boolean;
  hasRaceDealer?: boolean;
  hasSwordDealer?: boolean;
  hasStyleTeacher?: boolean;
  questKills: number;
  questRewardXp: number;
  questRewardBeli: number;
  enemy: IslandEnemyDef;
  boss?: IslandEnemyDef;
}

export interface BoatDef {
  id: string;
  name: string;
  price: number;
  speed: number;
  turnSpeed: number;
  hullColor: string;
  trimColor: string;
  sailColor: string;
  lanternColor: string;
  size: number;
  desc: string;
}

export interface BloxFruitsStats {
  melee: number;
  defense: number;
  sword: number;
  fruit: number;
}

export interface ActiveQuestState {
  islandId: string;
  targetName: string;
  kind?: 'kill' | 'boss' | 'seabeast' | 'chest';
  progress: number;
  goal: number;
  rewardXp: number;
  rewardBeli: number;
  rewardFragments?: number;
}

export interface SpecialQuestDef {
  id: string;
  title: string;
  desc: string;
  kind: 'seabeast' | 'chest';
  targetName: string;
  goal: number;
  rewardXp: number;
  rewardBeli: number;
  rewardFragments: number;
}

export const SPECIAL_QUESTS: SpecialQuestDef[] = [
  {
    id: 'sq-chests',
    title: 'Treasure Hunter',
    desc: 'Open 3 Treasure Chests scattered across the islands.',
    kind: 'chest',
    targetName: 'Treasure Chests',
    goal: 3,
    rewardXp: 420,
    rewardBeli: 2800,
    rewardFragments: 80,
  },
  {
    id: 'sq-seabeast',
    title: 'Sea Beast Slayer',
    desc: 'Hunt down and defeat the colossal roaming Sea Beast.',
    kind: 'seabeast',
    targetName: 'Sea Beast',
    goal: 1,
    rewardXp: 1650,
    rewardBeli: 9500,
    rewardFragments: 300,
  },
];

export interface BloxFruitsSave {
  level: number;
  xp: number;
  beli: number;
  fragments: number;
  bounty: number;
  statPoints: number;
  stats: BloxFruitsStats;
  equippedFruit: string | null;
  storedFruits: string[];
  fruitMastery: Record<string, number>;
  race: RaceId;
  ownedBoats: string[];
  activeBoat: string;
  ownedSwords: string[];
  equippedSword: string;
  ownedStyles: string[];
  equippedStyle: string;
  ownedAccessories: string[];
  equippedAccessory: string | null;
  auraUnlocked: boolean;
  auraLevel: number;
  instinctUnlocked: boolean;
  redeemedCodes: string[];
  spawnIsland: string;
  activeQuest: ActiveQuestState | null;
  totalRolls: number;
  totalDefeated: number;
  chestsOpened: number;
  seaBeastsSlain: number;
  awakenedNodes: Record<string, string[]>;
  currentSea?: 1 | 2 | 3;
}

export type AwakeningNodeId =
  | 'core'
  | 'dmg-1'
  | 'dmg-2'
  | 'dmg-3'
  | 'flow-1'
  | 'flow-2'
  | 'flow-3'
  | 'vit-1'
  | 'vit-2'
  | 'vit-3'
  | 'apex';

export type AwakeningBranch = 'core' | 'destruction' | 'mastery' | 'vitality' | 'apex';

export interface AwakeningBoosts {
  fruitDmgMult: number;
  m1DmgMult: number;
  cooldownMult: number;
  energyCostMult: number;
  energyRegenMult: number;
  hpBonus: number;
  energyBonus: number;
  speedMult: number;
  radiusMult: number;
  masteryMult: number;
  lifesteal: number;
  hpRegenBonus: number;
  isFullyAwakened: boolean;
}

export interface AwakeningNodeDef {
  id: AwakeningNodeId;
  name: string;
  shortLabel: string;
  branch: AwakeningBranch;
  tier: 0 | 1 | 2 | 3 | 4;
  costFragments: number;
  requires: AwakeningNodeId[];
  minAnyRequires?: number;
  // Normalized coordinates (0..100%) inside the tree canvas
  x: number;
  y: number;
  boostLines: string[];
  summary: string;
}

export const AWAKENING_SKILL_TREE: AwakeningNodeDef[] = [
  {
    id: 'core',
    name: 'Awakened Core',
    shortLabel: 'Core',
    branch: 'core',
    tier: 0,
    costFragments: 60,
    requires: [],
    x: 50,
    y: 12,
    boostLines: ['+10% Fruit Damage', '+40 Max HP'],
    summary: 'Unlocks the hidden resonance inside your equipped Blox Fruit and opens all three mastery paths.',
  },
  {
    id: 'dmg-1',
    name: 'Overcharged Output',
    shortLabel: 'Output',
    branch: 'destruction',
    tier: 1,
    costFragments: 80,
    requires: ['core'],
    x: 20,
    y: 33,
    boostLines: ['+15% Fruit Damage'],
    summary: 'Channels raw fruit energy into every Z, X, C, and V technique for harder-hitting combos.',
  },
  {
    id: 'flow-1',
    name: 'Rapid Recharge',
    shortLabel: 'Recharge',
    branch: 'mastery',
    tier: 1,
    costFragments: 80,
    requires: ['core'],
    x: 50,
    y: 33,
    boostLines: ['-12% Skill Cooldowns', '+35 Max Energy'],
    summary: 'Shortens recovery windows between fruit skills and expands your stamina reserve.',
  },
  {
    id: 'vit-1',
    name: 'Fortified Vessel',
    shortLabel: 'Vessel',
    branch: 'vitality',
    tier: 1,
    costFragments: 80,
    requires: ['core'],
    x: 80,
    y: 33,
    boostLines: ['+120 Max HP', '+2.5 HP/s Regen'],
    summary: 'Tempers your body against boss hits and restores health steadily during island battles.',
  },
  {
    id: 'dmg-2',
    name: 'Shatter Force',
    shortLabel: 'Shatter',
    branch: 'destruction',
    tier: 2,
    costFragments: 140,
    requires: ['dmg-1'],
    x: 18,
    y: 54,
    boostLines: ['+22% Fruit Damage', '+12% M1 & Sword Damage'],
    summary: 'Fuses fruit power directly into your basic attacks, swords, and fighting styles.',
  },
  {
    id: 'flow-2',
    name: 'Energy Conduit',
    shortLabel: 'Conduit',
    branch: 'mastery',
    tier: 2,
    costFragments: 140,
    requires: ['flow-1'],
    x: 50,
    y: 54,
    boostLines: ['-18% Energy Cost', '+25% Energy Regen'],
    summary: 'Reduces energy drain per cast so you can chain aerial and AoE skills relentlessly.',
  },
  {
    id: 'vit-2',
    name: 'Sky Stride',
    shortLabel: 'Stride',
    branch: 'vitality',
    tier: 2,
    costFragments: 140,
    requires: ['vit-1'],
    x: 82,
    y: 54,
    boostLines: ['+16% Move Speed', '+20 Max Energy'],
    summary: 'Lightens your footing across large islands and tightens your dodge speed.',
  },
  {
    id: 'dmg-3',
    name: 'Cataclysm Nova',
    shortLabel: 'Nova',
    branch: 'destruction',
    tier: 3,
    costFragments: 210,
    requires: ['dmg-2'],
    x: 20,
    y: 74,
    boostLines: ['+30% Skill Blast Radius', '+15% Fruit Damage'],
    summary: 'Expands projectiles, beams, domes, and meteors to sweep entire island camps at once.',
  },
  {
    id: 'flow-3',
    name: 'Mastery Resonance',
    shortLabel: 'Resonance',
    branch: 'mastery',
    tier: 3,
    costFragments: 210,
    requires: ['flow-2'],
    x: 50,
    y: 74,
    boostLines: ['+50% Fruit Mastery XP', '-14% Skill Cooldowns'],
    summary: 'Accelerates fruit mastery growth and pushes skill rotation speed to peak efficiency.',
  },
  {
    id: 'vit-3',
    name: 'Soul Siphon',
    shortLabel: 'Siphon',
    branch: 'vitality',
    tier: 3,
    costFragments: 210,
    requires: ['vit-2'],
    x: 80,
    y: 74,
    boostLines: ['+10% Fruit Lifesteal', '+150 Max HP'],
    summary: 'Converts a portion of every fruit hit into healing, ideal for Sea Beast and boss soloing.',
  },
  {
    id: 'apex',
    name: 'Full V2 Awakening',
    shortLabel: 'V2 Apex',
    branch: 'apex',
    tier: 4,
    costFragments: 320,
    requires: ['dmg-3', 'flow-3', 'vit-3'],
    minAnyRequires: 2,
    x: 50,
    y: 91,
    boostLines: ['+40% Fruit Damage', '+200 Max HP', '-16% Cooldowns', '+15% Blast Radius'],
    summary: 'Unlocks true V2 Awakening for this fruit with massive power, survivability, and radiant aura energy. Requires any 2 Tier-3 nodes.',
  },
];

export const AWAKENING_NODE_BY_ID: Record<AwakeningNodeId, AwakeningNodeDef> = Object.fromEntries(
  AWAKENING_SKILL_TREE.map((n) => [n.id, n])
) as Record<AwakeningNodeId, AwakeningNodeDef>;

export function isAwakeningNodeUnlocked(unlocked: string[], id: AwakeningNodeId): boolean {
  return unlocked.includes(id);
}

export function canUnlockAwakeningNode(unlocked: string[], node: AwakeningNodeDef): boolean {
  if (unlocked.includes(node.id)) return false;
  if (node.requires.length === 0) return true;
  const met = node.requires.filter((req) => unlocked.includes(req)).length;
  return met >= (node.minAnyRequires ?? node.requires.length);
}

export function computeAwakeningBoosts(unlocked: string[]): AwakeningBoosts {
  const has = (id: AwakeningNodeId) => unlocked.includes(id);
  let fruitDmgMult = 1;
  let m1DmgMult = 1;
  let cooldownMult = 1;
  let energyCostMult = 1;
  let energyRegenMult = 1;
  let hpBonus = 0;
  let energyBonus = 0;
  let speedMult = 1;
  let radiusMult = 1;
  let masteryMult = 1;
  let lifesteal = 0;
  let hpRegenBonus = 0;

  if (has('core')) { fruitDmgMult += 0.10; hpBonus += 40; }
  if (has('dmg-1')) { fruitDmgMult += 0.15; }
  if (has('dmg-2')) { fruitDmgMult += 0.22; m1DmgMult += 0.12; }
  if (has('dmg-3')) { fruitDmgMult += 0.15; radiusMult += 0.30; }
  if (has('flow-1')) { cooldownMult *= 0.88; energyBonus += 35; }
  if (has('flow-2')) { energyCostMult *= 0.82; energyRegenMult += 0.25; }
  if (has('flow-3')) { masteryMult += 0.50; cooldownMult *= 0.86; }
  if (has('vit-1')) { hpBonus += 120; hpRegenBonus += 2.5; }
  if (has('vit-2')) { speedMult += 0.16; energyBonus += 20; }
  if (has('vit-3')) { lifesteal += 0.10; hpBonus += 150; }
  if (has('apex')) { fruitDmgMult += 0.40; hpBonus += 200; cooldownMult *= 0.84; radiusMult += 0.15; }

  return {
    fruitDmgMult,
    m1DmgMult,
    cooldownMult,
    energyCostMult,
    energyRegenMult,
    hpBonus,
    energyBonus,
    speedMult,
    radiusMult,
    masteryMult,
    lifesteal,
    hpRegenBonus,
    isFullyAwakened: has('apex'),
  };
}

export function getFruitAwakeningSpentFragments(unlocked: string[]): number {
  return unlocked.reduce((sum, id) => {
    const node = AWAKENING_NODE_BY_ID[id as AwakeningNodeId];
    return sum + (node?.costFragments ?? 0);
  }, 0);
}

export const FRUIT_SHEET_URL = '/assets/aistudio/IMG_0710_052ea21e.jpeg';
export const FRUIT_SHEET_COLS = 11;
export const FRUIT_SHEET_ROWS = 5;

export const BLOX_SAVE_KEY = 'blox_fruits_save_v1';

export const RARITY_COLORS: Record<FruitRarity, { text: string; bg: string; border: string; glow: string }> = {
  Common: { text: '#e2e8f0', bg: '#1e293b', border: '#64748b', glow: '#94a3b8' },
  Uncommon: { text: '#86efac', bg: '#052e16', border: '#22c55e', glow: '#4ade80' },
  Rare: { text: '#7dd3fc', bg: '#082f49', border: '#0ea5e9', glow: '#38bdf8' },
  Legendary: { text: '#d8b4fe', bg: '#2e1065', border: '#a855f7', glow: '#c084fc' },
  Mythical: { text: '#fda4af', bg: '#4c0519', border: '#f43f5e', glow: '#fb7185' },
};

function makeSkills(
  color: string,
  accent: string,
  z: [string, FruitSkillKind, number, number, number, number, number, string],
  x: [string, FruitSkillKind, number, number, number, number, number, string],
  c: [string, FruitSkillKind, number, number, number, number, number, string],
  v: [string, FruitSkillKind, number, number, number, number, number, string]
): [BloxFruitSkill, BloxFruitSkill, BloxFruitSkill, BloxFruitSkill] {
  return [
    { key: 'Z', name: z[0], kind: z[1], damage: z[2], energy: z[3], cooldown: z[4], range: z[5], radius: z[6], color, accent, desc: z[7] },
    { key: 'X', name: x[0], kind: x[1], damage: x[2], energy: x[3], cooldown: x[4], range: x[5], radius: x[6], color, accent, desc: x[7] },
    { key: 'C', name: c[0], kind: c[1], damage: c[2], energy: c[3], cooldown: c[4], range: c[5], radius: c[6], color, accent, desc: c[7] },
    { key: 'V', name: v[0], kind: v[1], damage: v[2], energy: v[3], cooldown: v[4], range: v[5], radius: v[6], color: accent, accent: color, desc: v[7] },
  ];
}

// All 44 authentic Blox Fruits matching the exact 5-row, 11-column sprite sheet attached by the user!
export const BLOX_FRUITS: BloxFruitDef[] = [
  // ── ROW 0 (11 icons) ────────────────────────────────────────────────────
  {
    id: 'east-dragon', name: 'East Dragon', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 0, type: 'Beast',
    color: '#16a34a', accent: '#facc15', glow: '#4ade80', stemColor: '#fbbf24', motif: 'dragon',
    value: 15000000, stockPrice: 45000, weight: 1.2,
    skills: makeSkills('#22c55e', '#facc15',
      ['Heatwave Cannon', 'beam', 48, 18, 3.4, 44, 4.5, 'Golden dragon breath beam'],
      ['Draconic Rush', 'dash-strike', 44, 22, 4.4, 24, 5.5, 'Coil dash burning nearby foes'],
      ['Scorched Skies', 'meteor-rain', 72, 34, 8, 38, 9.5, 'Blazing dragon fireballs rain down'],
      ['Dragon Sovereign', 'transform', 62, 45, 13, 28, 12, 'Awaken emerald-gold Eastern Dragon!']
    ),
  },
  {
    id: 'west-dragon', name: 'West Dragon', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 1, type: 'Beast',
    color: '#059669', accent: '#f97316', glow: '#fb923c', stemColor: '#ef4444', motif: 'dragon',
    value: 15000000, stockPrice: 45000, weight: 1.2,
    skills: makeSkills('#10b981', '#f97316',
      ['Ember Beam', 'beam', 50, 18, 3.5, 46, 4.5, 'Twin-core solar flame lance'],
      ['Inferno Spiral', 'tornado', 46, 24, 5, 28, 7.5, 'Twisting vortex of golden flame'],
      ['Cataclysm Rain', 'meteor-rain', 76, 36, 8.5, 40, 10, 'Volcanic dragon meteors'],
      ['Imperial Flight', 'transform', 66, 45, 13, 30, 12, 'Full Western Dragon transformation!']
    ),
  },
  {
    id: 'kitsune', name: 'Kitsune', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 2, type: 'Beast',
    color: '#1d4ed8', accent: '#38bdf8', glow: '#60a5fa', stemColor: '#93c5fd', motif: 'kitsune',
    value: 8000000, stockPrice: 36000, weight: 1.8,
    skills: makeSkills('#2563eb', '#38bdf8',
      ['Accursed Enchant', 'projectile', 40, 14, 2.7, 42, 4, 'Twin azure foxfire orbs'],
      ['Tails of Burning', 'dash-strike', 46, 20, 4.1, 26, 5.5, 'Blazing phantom lunge'],
      ['Fox Fire Disruption', 'nova', 58, 28, 6.4, 22, 11.5, 'Nine-tail blue spirit explosion'],
      ['Azure Kitsune', 'transform', 64, 42, 12, 26, 12, 'Unleash mystical nine-tail speed!']
    ),
  },
  {
    id: 'crimson-kitsune', name: 'Crimson Kitsune', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 3, type: 'Beast',
    color: '#f8fafc', accent: '#ef4444', glow: '#fb923c', stemColor: '#dc2626', motif: 'kitsune',
    value: 8500000, stockPrice: 38000, weight: 1.5,
    skills: makeSkills('#ef4444', '#fde047',
      ['Shrine Fireball', 'projectile', 44, 15, 2.7, 42, 4, 'White-crimson spirit blaze'],
      ['Torii Dash', 'teleport-strike', 48, 22, 4.4, 28, 6, 'Blink slash through target'],
      ['Nine-Tail Nova', 'nova', 62, 30, 6.8, 22, 12, 'Radiant scarlet shrine blast'],
      ['Sacred Fox Form', 'transform', 66, 42, 12, 28, 12, 'Ascend into crimson fox guardian!']
    ),
  },
  {
    id: 'leopard', name: 'Tiger (Leopard)', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 4, type: 'Beast',
    color: '#f97316', accent: '#fde047', glow: '#fb923c', stemColor: '#f43f5e', motif: 'beast',
    value: 5000000, stockPrice: 28000, weight: 2.2,
    skills: makeSkills('#f97316', '#fde047',
      ['Finger Revolver', 'projectile', 38, 14, 2.5, 38, 3.4, 'Rapid claw shockwave'],
      ['Spiraling Kick', 'dash-strike', 44, 18, 3.9, 24, 5, 'Blazing high-speed blitz'],
      ['Afterimage Assault', 'teleport-strike', 54, 28, 6.1, 28, 7.5, 'Blink claw combo burst'],
      ['Apex Beast', 'transform', 60, 40, 12, 24, 10, 'Explosive predator transformation!']
    ),
  },
  {
    id: 'wolf', name: 'Werewolf', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 5, type: 'Beast',
    color: '#64748b', accent: '#c084fc', glow: '#a855f7', stemColor: '#9333ea', motif: 'beast',
    value: 4500000, stockPrice: 26000, weight: 2.4,
    skills: makeSkills('#7c3aed', '#e2e8f0',
      ['Moonlit Claw', 'projectile', 38, 14, 2.7, 36, 3.8, 'Violet crescent rend'],
      ['Shadow Pounce', 'dash-strike', 46, 20, 4.1, 24, 5.5, 'Ferocious leaping strike'],
      ['Lunar Howl', 'nova', 54, 28, 6.5, 22, 12, 'Sonic shockwave howl'],
      ['Eclipse Fenrir', 'transform', 60, 42, 12, 26, 11, 'Phantom wolf overdrive!']
    ),
  },
  {
    id: 'buddha', name: 'Buddha', rarity: 'Legendary', tierRow: 1, spriteRow: 0, spriteCol: 6, type: 'Beast',
    color: '#facc15', accent: '#f97316', glow: '#fde047', stemColor: '#fef08a', motif: 'buddha',
    value: 1200000, stockPrice: 12000, weight: 5,
    skills: makeSkills('#facc15', '#fb923c',
      ['Impact', 'nova', 34, 14, 3.4, 18, 10.5, 'Golden shockwave ring'],
      ['Heavenly Impact', 'sky-drop', 44, 22, 5.4, 28, 9.5, 'Giant palm crashes from above'],
      ['Light of Annihilation', 'beam', 50, 28, 6.8, 40, 6, 'Blinding golden judgment ray'],
      ['Buddha Transform', 'transform', 56, 36, 12, 22, 13, 'Grow into a colossal golden titan!']
    ),
  },
  {
    id: 'control', name: 'Control', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 7, type: 'Natural',
    color: '#3b82f6', accent: '#93c5fd', glow: '#60a5fa', stemColor: '#e0f2fe', motif: 'cloud',
    value: 3200000, stockPrice: 24000, weight: 2.5,
    skills: makeSkills('#3b82f6', '#bae6fd',
      ['Control Area', 'freeze-dome', 30, 16, 4.4, 26, 13, 'Expanding spatial ROOM dome'],
      ['Levitate Slam', 'sky-drop', 46, 22, 4.9, 32, 8.5, 'Drop shattered boulders'],
      ['Echo Knife', 'teleport-strike', 50, 26, 5.8, 28, 6.5, 'Blink spatial cut'],
      ['Gamma Rush', 'beam', 64, 38, 9.5, 40, 6, 'High-voltage surgical blitz']
    ),
  },
  {
    id: 'gas', name: 'Gas', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 8, type: 'Elemental',
    color: '#4c1d95', accent: '#38bdf8', glow: '#c084fc', stemColor: '#7dd3fc', motif: 'skull',
    value: 3200000, stockPrice: 24000, weight: 2.6, elementalDodge: true,
    skills: makeSkills('#7e22ce', '#38bdf8',
      ['Suffocating Fumes', 'projectile', 36, 14, 2.7, 36, 4.5, 'Toxic blue-violet blast'],
      ['Raging Vapor', 'tornado', 46, 22, 5.1, 28, 8.5, 'Swirling spectral gas vortex'],
      ['Ignition Burst', 'nova', 54, 28, 6.5, 22, 11.5, 'Ignited plasma detonation'],
      ['Gas Knight', 'transform', 62, 40, 12, 26, 11, 'Erupt with ethereal flame armor!']
    ),
  },
  {
    id: 'dough', name: 'Dough', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 9, type: 'Elemental',
    color: '#f5f3ff', accent: '#c084fc', glow: '#e9d5ff', stemColor: '#f472b6', motif: 'dough',
    value: 2800000, stockPrice: 22000, weight: 2.8, elementalDodge: true,
    skills: makeSkills('#e9d5ff', '#ec4899',
      ['Missile Jab', 'dash-strike', 40, 16, 3.1, 28, 5, 'High-impact dough punch'],
      ['Pastry River', 'beam', 44, 20, 4.6, 36, 5.5, 'Sweeping sticky barrage'],
      ['Piercing Clothesline', 'tornado', 50, 28, 6.2, 24, 8, 'Spinning spiked dough wheel'],
      ['Dough Fist Barrage', 'meteor-rain', 66, 40, 10.5, 36, 10, 'Raining awakened giant fists!']
    ),
  },
  {
    id: 'portal', name: 'Portal', rarity: 'Legendary', tierRow: 1, spriteRow: 0, spriteCol: 10, type: 'Natural',
    color: '#0284c7', accent: '#67e8f9', glow: '#38bdf8', stemColor: '#cffafe', motif: 'portal',
    value: 1900000, stockPrice: 15000, weight: 4.5,
    skills: makeSkills('#0ea5e9', '#67e8f9',
      ['Portal Dash', 'teleport-strike', 36, 14, 2.9, 32, 5.5, 'Warp straight onto target'],
      ['Parallel Escape', 'dash-strike', 28, 16, 4.4, 28, 4.5, 'Phase slip with shockwave'],
      ['Dimensional Rift', 'freeze-dome', 46, 26, 6.8, 26, 12, 'Trap foes in mirror rift'],
      ['World Warp', 'nova', 58, 36, 10.5, 24, 13, 'Collapse portal energy around you']
    ),
  },

  // ── ROW 1 (6 icons) ─────────────────────────────────────────────────────
  {
    id: 'yeti', name: 'Yeti', rarity: 'Mythical', tierRow: 2, spriteRow: 1, spriteCol: 0, type: 'Beast',
    color: '#bae6fd', accent: '#38bdf8', glow: '#e0f2fe', stemColor: '#92400e', motif: 'beast',
    value: 5000000, stockPrice: 28000, weight: 2.0,
    skills: makeSkills('#7dd3fc', '#f8fafc',
      ['Glacier Punch', 'projectile', 42, 15, 2.9, 38, 4.2, 'Hurl jagged frost boulder'],
      ['Arctic Slam', 'sky-drop', 50, 22, 4.9, 28, 9, 'Leap and shatter ice beneath'],
      ['Blizzard Roar', 'freeze-dome', 54, 28, 6.8, 24, 12, 'Freeze everyone in howling gale'],
      ['Yeti Rampage', 'transform', 64, 42, 12, 28, 12, 'Unleash frost titan fury!']
    ),
  },
  {
    id: 'light', name: 'Light', rarity: 'Rare', tierRow: 2, spriteRow: 1, spriteCol: 1, type: 'Elemental',
    color: '#facc15', accent: '#fef08a', glow: '#fde047', stemColor: '#65a30d', motif: 'star',
    value: 650000, stockPrice: 6500, weight: 10, elementalDodge: true,
    skills: makeSkills('#fde047', '#ffffff',
      ['Light Ray', 'beam', 34, 12, 2.4, 50, 4, 'Piercing laser beam'],
      ['Barrage of Light', 'meteor-rain', 44, 20, 4.8, 36, 8.5, 'Rain radiant photon beams'],
      ['Reflection Kick', 'teleport-strike', 42, 22, 5.1, 32, 5.5, 'Warp at lightspeed and kick'],
      ['Sky Beam Judgment', 'sky-drop', 54, 32, 8.2, 38, 10, 'Giant golden pillar from heaven']
    ),
  },
  {
    id: 'magma', name: 'Magma', rarity: 'Rare', tierRow: 2, spriteRow: 1, spriteCol: 2, type: 'Elemental',
    color: '#1c1917', accent: '#f97316', glow: '#ef4444', stemColor: '#dc2626', motif: 'lava',
    value: 960000, stockPrice: 8200, weight: 8, elementalDodge: true,
    skills: makeSkills('#f97316', '#facc15',
      ['Magma Clap', 'projectile', 40, 14, 2.7, 36, 4.5, 'Molten volcanic boulder'],
      ['Magma Eruption', 'nova', 48, 20, 4.7, 18, 10.5, 'Lava bursts beneath your feet'],
      ['Magma Hound', 'dash-strike', 52, 26, 5.9, 28, 6, 'Charging lava wolf jaws'],
      ['Volcanic Storm', 'meteor-rain', 68, 36, 9.2, 38, 11, 'Hellish rain of magma fists']
    ),
  },
  {
    id: 'pain', name: 'Pain', rarity: 'Legendary', tierRow: 2, spriteRow: 1, spriteCol: 3, type: 'Natural',
    color: '#fda4af', accent: '#ffffff', glow: '#fb7185', stemColor: '#9f1239', motif: 'paw',
    value: 2300000, stockPrice: 16000, weight: 4,
    skills: makeSkills('#fb7185', '#ffffff',
      ['Heavy Pain', 'projectile', 36, 14, 2.7, 42, 3.8, 'Air-pressure paw cannon'],
      ['Pain Barrage', 'beam', 42, 20, 4.5, 38, 4.5, 'Shockwave volley burst'],
      ['Self Repel', 'teleport-strike', 46, 24, 5.4, 30, 6, 'Launch yourself like a comet'],
      ['Torture Bomb', 'nova', 66, 38, 10, 28, 14, 'Massive crimson paw dome blast']
    ),
  },
  {
    id: 'rumble', name: 'Rumble', rarity: 'Legendary', tierRow: 2, spriteRow: 1, spriteCol: 4, type: 'Elemental',
    color: '#1e3a8a', accent: '#38bdf8', glow: '#0ea5e9', stemColor: '#7dd3fc', motif: 'lightning',
    value: 2100000, stockPrice: 15500, weight: 4.5, elementalDodge: true,
    skills: makeSkills('#38bdf8', '#e0f2fe',
      ['Lightning Bolt', 'beam', 40, 14, 2.7, 46, 4.2, 'Instant azure thunder lance'],
      ['Sky Judgment', 'sky-drop', 50, 22, 5.1, 34, 9.5, 'Colossal thunderbolt strike'],
      ['Electric Flash', 'teleport-strike', 44, 20, 4.4, 28, 5.5, 'Zap dash shock stun'],
      ['Thunderball Destruction', 'nova', 68, 40, 10.5, 28, 14, 'Giant descending storm sphere']
    ),
  },
  {
    id: 'spirit', name: 'Spirit', rarity: 'Mythical', tierRow: 2, spriteRow: 1, spriteCol: 5, type: 'Natural',
    color: '#38bdf8', accent: '#f43f5e', glow: '#c084fc', stemColor: '#fde047', motif: 'split',
    value: 3400000, stockPrice: 24500, weight: 2.4,
    skills: makeSkills('#38bdf8', '#f43f5e',
      ['Frost Soul', 'projectile', 38, 14, 2.7, 38, 4, 'Dual-tone soul flare'],
      ['Wrath of Ra', 'beam', 48, 22, 4.9, 40, 5, 'Twin sun & storm surge'],
      ['Spirits Barrage', 'meteor-rain', 56, 30, 7, 34, 9.5, 'Swarming fire & ice souls'],
      ['End Times', 'nova', 66, 40, 10.5, 24, 13, 'Duality storm detonation']
    ),
  },

  // ── ROW 2 (10 icons) ────────────────────────────────────────────────────
  {
    id: 't-rex', name: 'T-Rex', rarity: 'Mythical', tierRow: 3, spriteRow: 2, spriteCol: 0, type: 'Beast',
    color: '#e7e5e4', accent: '#78350f', glow: '#f59e0b', stemColor: '#14532d', motif: 'skull',
    value: 2700000, stockPrice: 21000, weight: 2.8,
    skills: makeSkills('#f59e0b', '#fef3c7',
      ['Tail Swipe', 'dash-strike', 40, 14, 2.7, 22, 5.5, 'Prehistoric tail cleave'],
      ['Predatory Screech', 'nova', 46, 20, 4.7, 20, 10, 'Fear-inducing roar shockwave'],
      ['Hunter Leap', 'sky-drop', 52, 26, 6.1, 28, 9, 'Brutal apex stomp from above'],
      ['Reptilian Overlord', 'transform', 60, 40, 12, 26, 11, 'Ancient tyrant predator aura!']
    ),
  },
  {
    id: 'ice', name: 'Ice', rarity: 'Uncommon', tierRow: 3, spriteRow: 2, spriteCol: 1, type: 'Elemental',
    color: '#38bdf8', accent: '#e0f2fe', glow: '#7dd3fc', stemColor: '#1e293b', motif: 'crystal',
    value: 350000, stockPrice: 3500, weight: 16, elementalDodge: true,
    skills: makeSkills('#38bdf8', '#e0f2fe',
      ['Ice Spears', 'projectile', 28, 10, 2.3, 38, 3.2, 'Razor icicle lance'],
      ['Ice Surge', 'beam', 34, 16, 4.1, 34, 4.8, 'Freezing glacier wave'],
      ['Glacial Epoch', 'freeze-dome', 40, 24, 6.3, 22, 11, 'Freeze all nearby foes solid'],
      ['Absolute Zero', 'sky-drop', 50, 32, 9.2, 30, 10, 'Giant falling ice berg']
    ),
  },
  {
    id: 'mammoth', name: 'Mammoth', rarity: 'Mythical', tierRow: 3, spriteRow: 2, spriteCol: 2, type: 'Beast',
    color: '#581c87', accent: '#fbbf24', glow: '#a855f7', stemColor: '#a3e635', motif: 'beast',
    value: 2700000, stockPrice: 20500, weight: 2.8,
    skills: makeSkills('#9333ea', '#fde047',
      ['Ancient Tusks', 'dash-strike', 40, 16, 3.1, 24, 5.5, 'Crushing ivory charge'],
      ['Stampede', 'tornado', 46, 24, 5.3, 26, 8, 'Rumbling earthquake rush'],
      ['Permafrost Quake', 'nova', 52, 28, 6.8, 22, 12, 'Massive shockwave stomp'],
      ['Mammoth Form', 'transform', 60, 42, 12, 26, 12, 'Heavy armored titan mode!']
    ),
  },
  {
    id: 'gravity', name: 'Gravity', rarity: 'Mythical', tierRow: 3, spriteRow: 2, spriteCol: 3, type: 'Natural',
    color: '#6d28d9', accent: '#c084fc', glow: '#a855f7', stemColor: '#e9d5ff', motif: 'crystal',
    value: 2500000, stockPrice: 18500, weight: 3,
    skills: makeSkills('#8b5cf6', '#e9d5ff',
      ['Gravity Push', 'nova', 36, 14, 2.9, 20, 10, 'Violet force repulsion wave'],
      ['Gravity Obeisance', 'freeze-dome', 44, 22, 5.1, 26, 12, 'Pin targets to the earth'],
      ['Meteor Pitch', 'sky-drop', 54, 28, 6.6, 34, 10, 'Tear a glowing boulder from orbit'],
      ['Meteor Shower', 'meteor-rain', 66, 38, 10, 38, 12, 'Apocalyptic cosmic barrage!']
    ),
  },
  {
    id: 'blizzard', name: 'Blizzard', rarity: 'Legendary', tierRow: 3, spriteRow: 2, spriteCol: 4, type: 'Elemental',
    color: '#e0f2fe', accent: '#38bdf8', glow: '#bae6fd', stemColor: '#ffffff', motif: 'cloud',
    value: 2400000, stockPrice: 16800, weight: 3.8, elementalDodge: true,
    skills: makeSkills('#bae6fd', '#38bdf8',
      ['Snowflake Shuriken', 'projectile', 34, 14, 2.7, 38, 3.8, 'Spinning frost blade'],
      ['White Out', 'freeze-dome', 42, 22, 5, 24, 12, 'Blinding icy domain'],
      ['Howling Gales', 'tornado', 48, 26, 6.3, 26, 9, 'Tornado of biting snow'],
      ['Blizzard Domain', 'meteor-rain', 60, 36, 9.8, 34, 12, 'Raging glacial hailstorm']
    ),
  },
  {
    id: 'venom', name: 'Venom', rarity: 'Mythical', tierRow: 3, spriteRow: 2, spriteCol: 5, type: 'Natural',
    color: '#7f1d1d', accent: '#9333ea', glow: '#c026d3', stemColor: '#f59e0b', motif: 'skull',
    value: 3000000, stockPrice: 22500, weight: 2.6,
    skills: makeSkills('#a21caf', '#ef4444',
      ['Poison Daggers', 'projectile', 38, 14, 2.7, 38, 3.8, 'Corrosive purple venom fangs'],
      ['Noxious Shot', 'beam', 44, 20, 4.7, 36, 5, 'Toxic sludge stream'],
      ['Venomous Fog', 'nova', 52, 28, 6.6, 22, 12, 'Melting poison pool eruption'],
      ['Hydra Transform', 'transform', 64, 42, 12, 28, 12, 'Awaken three-headed venom aura!']
    ),
  },
  {
    id: 'shadow', name: 'Shadow', rarity: 'Mythical', tierRow: 3, spriteRow: 2, spriteCol: 6, type: 'Natural',
    color: '#4c1d95', accent: '#e879f9', glow: '#a855f7', stemColor: '#f43f5e', motif: 'wing',
    value: 2900000, stockPrice: 21500, weight: 2.7,
    skills: makeSkills('#9333ea', '#e879f9',
      ['Somber Rebellion', 'projectile', 36, 14, 2.7, 38, 3.6, 'Swarming dark bats'],
      ['Shade Step', 'teleport-strike', 44, 20, 4.4, 28, 6, 'Shadow blink ambush'],
      ['Umbrage', 'tornado', 50, 28, 6.6, 24, 9, 'Rising bat vortex'],
      ['Corvus Torment', 'nova', 62, 38, 10.5, 26, 13, 'Massive nocturnal explosion']
    ),
  },
  {
    id: 'diamond', name: 'Diamond', rarity: 'Uncommon', tierRow: 3, spriteRow: 2, spriteCol: 7, type: 'Natural',
    color: '#0284c7', accent: '#bae6fd', glow: '#38bdf8', stemColor: '#7dd3fc', motif: 'crystal',
    value: 600000, stockPrice: 5200, weight: 14,
    skills: makeSkills('#0ea5e9', '#e0f2fe',
      ['Encrust', 'transform', 26, 14, 6, 14, 6, 'Diamond armor shell'],
      ['Beaming Tackle', 'dash-strike', 34, 16, 3.5, 22, 5, 'Shining armored lunge'],
      ['Diamond Hail', 'meteor-rain', 44, 24, 6, 32, 9, 'Shower razor gem shards'],
      ['Crystal Flash', 'nova', 48, 30, 8.2, 22, 11, 'Blinding jewel blast']
    ),
  },
  {
    id: 'sound', name: 'Sound', rarity: 'Legendary', tierRow: 3, spriteRow: 2, spriteCol: 8, type: 'Natural',
    color: '#7e22ce', accent: '#f472b6', glow: '#e879f9', stemColor: '#ec4899', motif: 'speaker',
    value: 1700000, stockPrice: 13500, weight: 5,
    skills: makeSkills('#d946ef', '#38bdf8',
      ['Rhapsody Notes', 'projectile', 34, 12, 2.4, 38, 3.8, 'Musical energy chords'],
      ['Fortissimo', 'beam', 42, 20, 4.7, 38, 5.2, 'Sonic bassline laser'],
      ['Tempo Drop', 'nova', 50, 26, 6.4, 22, 12, 'Party shockwave beat drop'],
      ['Glorious Harmony', 'meteor-rain', 60, 36, 9.8, 34, 11, 'Sympathetic disco beam rain']
    ),
  },
  {
    id: 'phoenix', name: 'Phoenix', rarity: 'Legendary', tierRow: 3, spriteRow: 2, spriteCol: 9, type: 'Beast',
    color: '#2563eb', accent: '#fbbf24', glow: '#38bdf8', stemColor: '#f97316', motif: 'wing',
    value: 1800000, stockPrice: 14200, weight: 4.6,
    skills: makeSkills('#38bdf8', '#fde047',
      ['Cannon', 'projectile', 32, 12, 2.7, 38, 4, 'Blue healing fire orb'],
      ['Swift Flight', 'dash-strike', 38, 18, 4.1, 26, 5.5, 'Winged azure flame dive'],
      ['Regeneration Flames', 'nova', 32, 26, 7.8, 18, 10, 'Healing flame burst'],
      ['Phoenix Form', 'transform', 56, 38, 12, 26, 12, 'Ascend with blazing blue wings!']
    ),
  },

  // ── ROW 3 (11 icons) ────────────────────────────────────────────────────
  {
    id: 'creation', name: 'Creation (Barrier)', rarity: 'Legendary', tierRow: 4, spriteRow: 3, spriteCol: 0, type: 'Natural',
    color: '#2563eb', accent: '#ef4444', glow: '#facc15', stemColor: '#22c55e', motif: 'rubik',
    value: 1400000, stockPrice: 11200, weight: 5.5,
    skills: makeSkills('#3b82f6', '#facc15',
      ['Block Wall', 'nova', 32, 14, 3.1, 18, 9, 'Pop vibrant prism barrier'],
      ['Cube Crash', 'sky-drop', 44, 22, 5.1, 30, 8.5, 'Drop giant puzzle cubes'],
      ['Prism Rush', 'dash-strike', 40, 20, 4.7, 24, 5.5, 'Ricochet cube dash'],
      ['Grand Construct', 'meteor-rain', 56, 34, 9.2, 34, 10, 'Storm of neon cube blocks']
    ),
  },
  {
    id: 'eagle', name: 'Eagle (Falcon)', rarity: 'Uncommon', tierRow: 4, spriteRow: 3, spriteCol: 1, type: 'Beast',
    color: '#f8fafc', accent: '#b91c1c', glow: '#fca5a5', stemColor: '#78350f', motif: 'wing',
    value: 550000, stockPrice: 4800, weight: 15,
    skills: makeSkills('#f1f5f9', '#ef4444',
      ['Feather Slice', 'projectile', 26, 10, 2.3, 38, 3.2, 'Razor wing feathers'],
      ['Soaring Talon', 'dash-strike', 32, 16, 3.7, 24, 5, 'High-speed talon dive'],
      ['Gale Flap', 'tornado', 38, 22, 5.3, 22, 8, 'Fierce gust cyclone'],
      ['Sky Sovereign', 'transform', 44, 32, 10, 24, 10, 'Spread mighty white wings!']
    ),
  },
  {
    id: 'dark', name: 'Dark', rarity: 'Uncommon', tierRow: 4, spriteRow: 3, spriteCol: 2, type: 'Elemental',
    color: '#3b0764', accent: '#d946ef', glow: '#a855f7', stemColor: '#581c87', motif: 'portal',
    value: 500000, stockPrice: 4400, weight: 15, elementalDodge: true,
    skills: makeSkills('#581c87', '#e879f9',
      ['Dark Rocks', 'projectile', 28, 12, 2.5, 36, 4, 'Abyssal gravitational stones'],
      ['Black Spiral', 'tornado', 36, 18, 4.5, 24, 8.5, 'Pulling black hole vortex'],
      ['Black Hole', 'freeze-dome', 40, 24, 6.2, 24, 11.5, 'Bind targets in darkness'],
      ['Endless Hole', 'nova', 50, 32, 9.2, 24, 12, 'Void pulse detonation']
    ),
  },
  {
    id: 'blade-purple', name: 'Gravity Blade', rarity: 'Rare', tierRow: 4, spriteRow: 3, spriteCol: 3, type: 'Natural',
    color: '#7c3aed', accent: '#c4b5fd', glow: '#a78bfa', stemColor: '#22c55e', motif: 'blade',
    value: 750000, stockPrice: 6900, weight: 11,
    skills: makeSkills('#8b5cf6', '#ede9fe',
      ['Violet Slash', 'projectile', 30, 10, 2.1, 38, 3.5, 'Crescent energy slice'],
      ['Phantom Cut', 'teleport-strike', 38, 18, 4.1, 26, 5.5, 'Blink bisect attack'],
      ['Blade Storm', 'tornado', 42, 24, 5.8, 24, 8, 'Spinning cyclone of blades'],
      ['Severance', 'beam', 52, 32, 8.2, 40, 5.5, 'Wide violet spatial cut']
    ),
  },
  {
    id: 'flame', name: 'Flame', rarity: 'Uncommon', tierRow: 4, spriteRow: 3, spriteCol: 4, type: 'Elemental',
    color: '#f97316', accent: '#fde047', glow: '#fb923c', stemColor: '#22c55e', motif: 'flame',
    value: 250000, stockPrice: 2800, weight: 18, elementalDodge: true,
    skills: makeSkills('#f97316', '#fde047',
      ['Fire Bullets', 'projectile', 26, 10, 2.1, 38, 3.5, 'Rapid blazing fireballs'],
      ['Burning Blast', 'beam', 32, 16, 3.7, 34, 4.5, 'Searing flame column'],
      ['Fire Pillar', 'tornado', 38, 22, 5.5, 24, 8.5, 'Towering fiery cyclone'],
      ['Flame Destroyer', 'sky-drop', 52, 32, 8.8, 34, 11, 'Colossal miniature sun']
    ),
  },
  {
    id: 'love', name: 'Love', rarity: 'Legendary', tierRow: 4, spriteRow: 3, spriteCol: 5, type: 'Natural',
    color: '#ec4899', accent: '#fda4af', glow: '#f472b6', stemColor: '#fbcfe8', motif: 'heart',
    value: 1300000, stockPrice: 10500, weight: 6,
    skills: makeSkills('#ec4899', '#fbcfe8',
      ['Heart Shot', 'projectile', 32, 12, 2.4, 40, 3.8, 'Piercing love arrow'],
      ['Cupid Rush', 'dash-strike', 38, 18, 3.9, 24, 5.5, 'Dazzling pink heart dash'],
      ['Irresistible Attraction', 'nova', 46, 24, 6.1, 20, 11, 'Charm shockwave burst'],
      ['Besto Friendo', 'meteor-rain', 56, 34, 9.2, 34, 10, 'Shower glowing heart bombs']
    ),
  },
  {
    id: 'spider', name: 'Spider', rarity: 'Legendary', tierRow: 4, spriteRow: 3, spriteCol: 6, type: 'Natural',
    color: '#f8fafc', accent: '#64748b', glow: '#e2e8f0', stemColor: '#fb7185', motif: 'web',
    value: 1500000, stockPrice: 11800, weight: 5.5,
    skills: makeSkills('#f8fafc', '#cbd5e1',
      ['Thermal Laceration', 'beam', 34, 12, 2.4, 42, 3.5, 'Razor silk thread whip'],
      ['Multi-String Attack', 'projectile', 38, 18, 3.9, 40, 4.2, 'Web barrage lance'],
      ['Silk Prison', 'freeze-dome', 42, 24, 6.1, 24, 11, 'Tangle foes in silk dome'],
      ['Heavenly Punishment', 'meteor-rain', 58, 36, 9.2, 36, 10.5, 'Storm of razor silk pillars']
    ),
  },
  {
    id: 'quake', name: 'Quake', rarity: 'Legendary', tierRow: 4, spriteRow: 3, spriteCol: 7, type: 'Natural',
    color: '#1d4ed8', accent: '#bae6fd', glow: '#60a5fa', stemColor: '#93c5fd', motif: 'crystal',
    value: 1000000, stockPrice: 9500, weight: 6.8,
    skills: makeSkills('#3b82f6', '#ffffff',
      ['Quake Punch', 'projectile', 36, 14, 2.7, 34, 5, 'Cracked-air shock punch'],
      ['Fatal Demolisher', 'nova', 46, 22, 5.1, 22, 12, 'Shatter the air around you'],
      ['Air Crusher', 'beam', 50, 28, 6.6, 38, 6, 'Shattering seismic wave'],
      ['Sea Quake', 'meteor-rain', 64, 38, 10.5, 38, 13, 'Massive twin tsunami tremor']
    ),
  },
  {
    id: 'ghost', name: 'Ghost', rarity: 'Rare', tierRow: 4, spriteRow: 3, spriteCol: 8, type: 'Natural',
    color: '#f8fafc', accent: '#38bdf8', glow: '#cbd5e1', stemColor: '#64748b', motif: 'ghost',
    value: 940000, stockPrice: 7800, weight: 9,
    skills: makeSkills('#e2e8f0', '#38bdf8',
      ['Shivering Possession', 'projectile', 30, 12, 2.5, 36, 4, 'Chilling phantom bolt'],
      ['Spectral Slash', 'dash-strike', 36, 18, 3.9, 24, 5.5, 'Ethereal scythe cleave'],
      ['Cries of Underworld', 'freeze-dome', 40, 24, 6.1, 22, 11, 'Eerie haunting stun ring'],
      ['Ghost Busters', 'nova', 52, 32, 8.8, 24, 12, 'Phantom clone explosion']
    ),
  },
  {
    id: 'rubber', name: 'Rubber', rarity: 'Rare', tierRow: 4, spriteRow: 3, spriteCol: 9, type: 'Natural',
    color: '#ec4899', accent: '#f472b6', glow: '#f9a8d4', stemColor: '#22c55e', motif: 'dough',
    value: 750000, stockPrice: 6800, weight: 10.5,
    skills: makeSkills('#f472b6', '#ffffff',
      ['Cannon', 'projectile', 28, 10, 2.1, 38, 3.8, 'Elastic Gum-Gum punch'],
      ['Smash', 'sky-drop', 36, 18, 4.1, 26, 8, 'Giant balloon fist slam'],
      ['Rush', 'dash-strike', 40, 22, 5.1, 26, 5.5, 'High-speed Gatling flurry'],
      ['Gear Second', 'transform', 48, 32, 10, 24, 10, 'Steaming pink speed overdrive!']
    ),
  },
  {
    id: 'bomb', name: 'Bomb', rarity: 'Common', tierRow: 4, spriteRow: 3, spriteCol: 10, type: 'Natural',
    color: '#451a03', accent: '#fb923c', glow: '#ef4444', stemColor: '#f59e0b', motif: 'bomb',
    value: 80000, stockPrice: 1200, weight: 22,
    skills: makeSkills('#ef4444', '#fde047',
      ['Targeted Bomb', 'projectile', 24, 10, 2.3, 34, 4.5, 'Lob a timed explosive'],
      ['Bomb Grab', 'dash-strike', 28, 14, 3.7, 18, 6, 'Close-range blast strike'],
      ['Land Mines', 'nova', 32, 18, 4.9, 16, 9.5, 'Cluster mine detonation'],
      ['Self Destruct', 'nova', 46, 28, 8.2, 22, 13, 'Huge crimson explosion']
    ),
  },

  // ── ROW 4 (6 icons) ─────────────────────────────────────────────────────
  {
    id: 'sand', name: 'Sand', rarity: 'Uncommon', tierRow: 5, spriteRow: 4, spriteCol: 0, type: 'Elemental',
    color: '#f59e0b', accent: '#fde68a', glow: '#fbbf24', stemColor: '#16a34a', motif: 'flame',
    value: 420000, stockPrice: 3800, weight: 16, elementalDodge: true,
    skills: makeSkills('#d97706', '#fef3c7',
      ['Desert Spada', 'beam', 28, 12, 2.5, 36, 4.2, 'Cutting desert sand blade'],
      ['Desert Funeral', 'freeze-dome', 34, 18, 4.7, 22, 9.5, 'Quicksand trap vortex'],
      ['Sand Tornado', 'tornado', 38, 22, 5.6, 24, 8.5, 'Searing dune cyclone'],
      ['Heavy Sand', 'sky-drop', 46, 30, 8.2, 30, 10, 'Collapsing canyon slam']
    ),
  },
  {
    id: 'smoke', name: 'Smoke', rarity: 'Common', tierRow: 5, spriteRow: 4, spriteCol: 1, type: 'Elemental',
    color: '#e2e8f0', accent: '#3b82f6', glow: '#93c5fd', stemColor: '#1e3a8a', motif: 'smoke',
    value: 100000, stockPrice: 1500, weight: 22, elementalDodge: true,
    skills: makeSkills('#cbd5e1', '#60a5fa',
      ['Smoke Slam', 'dash-strike', 24, 10, 2.4, 22, 5, 'Lunging vapor punch'],
      ['Smoke Blast', 'projectile', 26, 14, 3.1, 34, 4.5, 'Dense smoke cannon'],
      ['Smoke Liberation', 'tornado', 32, 20, 5.3, 22, 9, 'Rising choking storm'],
      ['Fog Burst', 'nova', 40, 28, 8.2, 22, 11, 'Sweeping cloud detonation']
    ),
  },
  {
    id: 'rocket', name: 'Rocket', rarity: 'Common', tierRow: 5, spriteRow: 4, spriteCol: 2, type: 'Natural',
    color: '#94a3b8', accent: '#e2e8f0', glow: '#cbd5e1', stemColor: '#22c55e', motif: 'bomb',
    value: 5000, stockPrice: 500, weight: 28,
    skills: makeSkills('#94a3b8', '#f97316',
      ['Missile Fist', 'projectile', 20, 8, 2.1, 34, 3.8, 'Launch a whistling rocket'],
      ['Air Strike', 'sky-drop', 26, 14, 3.9, 28, 7.5, 'Target aerial missile drop'],
      ['Blast Off', 'dash-strike', 28, 16, 4.4, 22, 5.5, 'Thruster boost ram'],
      ['Rocket Rain', 'meteor-rain', 36, 26, 7.8, 30, 9.5, 'Barrage of iron rockets']
    ),
  },
  {
    id: 'chop', name: 'Blade (Chop)', rarity: 'Common', tierRow: 5, spriteRow: 4, spriteCol: 3, type: 'Natural',
    color: '#1d4ed8', accent: '#93c5fd', glow: '#60a5fa', stemColor: '#22c55e', motif: 'blade',
    value: 30000, stockPrice: 800, weight: 26,
    skills: makeSkills('#2563eb', '#e2e8f0',
      ['Tackle', 'dash-strike', 22, 8, 2.1, 20, 4.5, 'Split-body lunge strike'],
      ['Dance', 'tornado', 28, 14, 3.9, 20, 7, 'Spinning blade whirlwind'],
      ['Party', 'nova', 32, 20, 5.3, 20, 9.5, 'Flying limbs barrage'],
      ['Sever Hurricane', 'meteor-rain', 40, 28, 8.2, 28, 9, 'Raining phantom blades']
    ),
  },
  {
    id: 'spike', name: 'Spike', rarity: 'Common', tierRow: 5, spriteRow: 4, spriteCol: 4, type: 'Natural',
    color: '#64748b', accent: '#a855f7', glow: '#cbd5e1', stemColor: '#16a34a', motif: 'blade',
    value: 180000, stockPrice: 2000, weight: 20,
    skills: makeSkills('#94a3b8', '#cbd5e1',
      ['Spike Summon', 'sky-drop', 24, 10, 2.3, 28, 6.5, 'Jagged ground spike erupt'],
      ['Whirlwind', 'tornado', 28, 14, 3.9, 22, 7.5, 'Needle spinning vortex'],
      ['Spiky Ball', 'dash-strike', 32, 18, 4.7, 24, 6, 'Rolling iron spike charge'],
      ['Spike Nova', 'nova', 40, 26, 7.8, 20, 11, 'Radial iron impale burst']
    ),
  },
  {
    id: 'spin', name: 'Spin', rarity: 'Common', tierRow: 5, spriteRow: 4, spriteCol: 5, type: 'Natural',
    color: '#cbd5e1', accent: '#64748b', glow: '#e2e8f0', stemColor: '#15803d', motif: 'spring',
    value: 7500, stockPrice: 650, weight: 26,
    skills: makeSkills('#cbd5e1', '#38bdf8',
      ['Razor Wind', 'projectile', 20, 8, 2.1, 34, 3.5, 'Rotating air cutter'],
      ['Tornado Assault', 'tornado', 26, 14, 4.1, 22, 7.5, 'Spinning propeller gust'],
      ['Helicopter Leap', 'dash-strike', 28, 16, 4.4, 24, 5, 'Flying propeller dash'],
      ['Spring Cyclone', 'nova', 38, 26, 7.8, 22, 10, 'Huge centrifugal blast']
    ),
  },

  // ── 12 NEW BEAST FRUITS (24 total Beast transformations!) ────────────────
  {
    id: 'cerberus', name: 'Cerberus', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 0, type: 'Beast',
    useProceduralArt: true, iconSymbol: '🐺',
    color: '#991b1b', accent: '#f97316', glow: '#ef4444', stemColor: '#450a0a', motif: 'beast',
    value: 11500000, stockPrice: 41000, weight: 1.8,
    skills: makeSkills('#dc2626', '#fb923c',
      ['Tri-Fang Snap', 'dash-strike', 46, 16, 2.9, 26, 5.5, 'Triple-headed hellhound bite lunge'],
      ['Hades Chainwave', 'projectile', 50, 22, 4.2, 42, 4.8, 'Seared magma chain volley'],
      ['Underworld Pounce', 'sky-drop', 62, 28, 6.2, 34, 9.5, 'Leap slam erupting hellfire'],
      ['Three-Headed Cerberus', 'transform', 74, 36, 9.0, 28, 11.5, 'Transform into towering 3-headed Hellhound!']
    ),
  },
  {
    id: 'griffin', name: 'Griffin', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 0, type: 'Beast',
    useProceduralArt: true, iconSymbol: '🦅',
    color: '#eab308', accent: '#fef08a', glow: '#facc15', stemColor: '#92400e', motif: 'wing',
    value: 9200000, stockPrice: 36000, weight: 2.2,
    skills: makeSkills('#eab308', '#f8fafc',
      ['Gale Talon', 'projectile', 42, 14, 2.6, 40, 4.2, 'Razor wind feather wave'],
      ['Royal Dive', 'sky-drop', 54, 22, 4.6, 36, 8.2, 'Golden meteor wing slam'],
      ['Cyclone Wingbeat', 'tornado', 58, 28, 6.5, 28, 9.5, 'Tempest vortex launched outward'],
      ['Sovereign Griffin', 'transform', 68, 34, 8.5, 26, 11.0, 'Transform into winged Golden Griffin!']
    ),
  },
  {
    id: 'leviathan-fruit', name: 'Leviathan', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 0, type: 'Beast',
    useProceduralArt: true, iconSymbol: '🌊',
    color: '#0369a1', accent: '#67e8f9', glow: '#0ea5e9', stemColor: '#0c4a6e', motif: 'dragon',
    value: 14000000, stockPrice: 46000, weight: 1.4,
    skills: makeSkills('#0284c7', '#a5f3fc',
      ['Abyssal Hydro', 'beam', 52, 18, 3.3, 46, 5.2, 'Freezing sea pressure beam'],
      ['Maelstrom Coil', 'tornado', 56, 24, 5.0, 30, 9.5, 'Whirlpool crushing nearby enemies'],
      ['Glacial Cataclysm', 'freeze-dome', 68, 32, 7.6, 34, 11.5, 'Flash-freeze giant tidal dome'],
      ['Ancient Leviathan', 'transform', 80, 40, 9.6, 30, 12.5, 'Transform into colossal Frost Sea Dragon!']
    ),
  },
  {
    id: 'hydra', name: 'Hydra', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 0, type: 'Beast',
    useProceduralArt: true, iconSymbol: '🐍',
    color: '#15803d', accent: '#a855f7', glow: '#4ade80', stemColor: '#14532d', motif: 'dragon',
    value: 10800000, stockPrice: 39000, weight: 1.9,
    skills: makeSkills('#16a34a', '#c084fc',
      ['Venom Spit', 'projectile', 44, 15, 2.7, 42, 4.6, 'Toxic acid serpent glob'],
      ['Coiling Ambush', 'teleport-strike', 52, 22, 4.5, 32, 7.5, 'Blink behind foe and fang strike'],
      ['Acid Rainstorm', 'meteor-rain', 66, 30, 7.0, 36, 10.0, 'Venom meteors carpeting the island'],
      ['Multi-Headed Hydra', 'transform', 72, 36, 8.8, 28, 11.5, 'Transform into 5-crested Venom Hydra!']
    ),
  },
  {
    id: 'sabertooth', name: 'Sabertooth', rarity: 'Legendary', tierRow: 2, spriteRow: 0, spriteCol: 0, type: 'Beast',
    useProceduralArt: true, iconSymbol: '🐯',
    color: '#d97706', accent: '#fef3c7', glow: '#fbbf24', stemColor: '#78350f', motif: 'beast',
    value: 5200000, stockPrice: 28000, weight: 3.8,
    skills: makeSkills('#d97706', '#fde68a',
      ['Ivory Fang Dash', 'dash-strike', 38, 14, 2.5, 26, 5.0, 'Blistering primeval predator slash'],
      ['Primal Roar', 'nova', 44, 20, 4.4, 24, 9.2, 'Shockwave roar knocking back foes'],
      ['Savanna Pounce', 'sky-drop', 52, 26, 6.0, 34, 8.4, 'Massive downward fang slam'],
      ['Apex Sabertooth', 'transform', 62, 32, 8.2, 26, 10.2, 'Transform into giant armored Sabertooth!']
    ),
  },
  {
    id: 'kraken', name: 'Kraken', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 0, type: 'Beast',
    useProceduralArt: true, iconSymbol: '🦑',
    color: '#4c1d95', accent: '#22d3ee', glow: '#8b5cf6', stemColor: '#1e1b4b', motif: 'beast',
    value: 10200000, stockPrice: 38000, weight: 2.0,
    skills: makeSkills('#6d28d9', '#22d3ee',
      ['Tentacle Whip', 'beam', 46, 16, 2.9, 44, 4.5, 'Colossal abyssal lash across field'],
      ['Ink Vortex', 'tornado', 50, 22, 4.8, 30, 9.0, 'Blinding deep-sea ink whirlpool'],
      ['Depth Charge', 'nova', 64, 30, 6.8, 28, 11.2, 'Crushing ocean pressure blast'],
      ['Dread Kraken', 'transform', 74, 38, 9.2, 30, 12.0, 'Transform into multi-tentacle Dread Kraken!']
    ),
  },
  {
    id: 'solar-phoenix', name: 'Solar Phoenix', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 0, type: 'Beast',
    useProceduralArt: true, iconSymbol: '🔥',
    color: '#ea580c', accent: '#fde047', glow: '#fb923c', stemColor: '#9a3412', motif: 'wing',
    value: 9800000, stockPrice: 37000, weight: 2.0,
    skills: makeSkills('#f97316', '#fef08a',
      ['Sunflare Plume', 'projectile', 44, 15, 2.6, 42, 4.5, 'Radiant solar feather burst'],
      ['Supernova Dive', 'sky-drop', 56, 24, 4.8, 36, 9.0, 'Crashing star-phoenix strike'],
      ['Coronal Ring', 'nova', 66, 30, 6.8, 28, 11.5, 'Blinding solar flare shockwave'],
      ['Ascended Sunbird', 'transform', 72, 36, 8.8, 28, 12.0, 'Transform into Radiant Solar Phoenix!']
    ),
  },
  {
    id: 'storm-garuda', name: 'Storm Garuda', rarity: 'Legendary', tierRow: 2, spriteRow: 0, spriteCol: 0, type: 'Beast',
    useProceduralArt: true, iconSymbol: '⚡',
    color: '#0284c7', accent: '#fde047', glow: '#38bdf8', stemColor: '#075985', motif: 'wing',
    value: 6400000, stockPrice: 31000, weight: 3.1,
    skills: makeSkills('#38bdf8', '#fde047',
      ['Tempest Feather', 'projectile', 40, 14, 2.5, 42, 4.0, 'Lightning-charged razor dart'],
      ['Thunderclap Swoop', 'dash-strike', 46, 20, 4.0, 30, 6.0, 'Electric air-splitting blitz'],
      ['Hurricane Judgment', 'meteor-rain', 60, 28, 6.8, 38, 10.0, 'Lightning bolts rain across island'],
      ['Garuda Avatar', 'transform', 66, 34, 8.4, 26, 11.2, 'Transform into Lightning Storm Garuda!']
    ),
  },
  {
    id: 'frost-wyrm', name: 'Frost Wyrm', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 0, type: 'Beast',
    useProceduralArt: true, iconSymbol: '❄️',
    color: '#06b6d4', accent: '#f0f9ff', glow: '#67e8f9', stemColor: '#164e63', motif: 'dragon',
    value: 11200000, stockPrice: 40000, weight: 1.8,
    skills: makeSkills('#22d3ee', '#f8fafc',
      ['Blizzard Fang', 'beam', 48, 17, 3.1, 45, 4.8, 'Absolute-zero draconic ray'],
      ['Icequake Surge', 'freeze-dome', 56, 24, 5.2, 30, 10.2, 'Encases foes inside frost spikes'],
      ['Permafrost Storm', 'tornado', 62, 30, 7.0, 32, 10.5, 'Freezing arctic vortex cyclone'],
      ['Glacial Wyrm', 'transform', 74, 38, 9.2, 30, 12.2, 'Transform into colossal Frost Wyrm!']
    ),
  },
  {
    id: 'obsidian-ape', name: 'Obsidian Ape', rarity: 'Legendary', tierRow: 2, spriteRow: 0, spriteCol: 0, type: 'Beast',
    useProceduralArt: true, iconSymbol: '🦍',
    color: '#27272a', accent: '#a855f7', glow: '#c084fc', stemColor: '#09090b', motif: 'beast',
    value: 5800000, stockPrice: 29000, weight: 3.4,
    skills: makeSkills('#52525b', '#c084fc',
      ['Boulder Crush', 'projectile', 42, 14, 2.7, 38, 5.0, 'Hurls blazing obsidian rock'],
      ['Titan Leap', 'sky-drop', 52, 22, 4.6, 32, 9.0, 'Seismic ape slam fracturing ground'],
      ['King Pound', 'nova', 58, 28, 6.4, 26, 10.5, 'Ground-shattering shockwave rings'],
      ['Obsidian Titan', 'transform', 68, 34, 8.6, 28, 11.8, 'Transform into towering Obsidian Gorilla!']
    ),
  },
  {
    id: 'celestial-fox', name: 'Celestial Fox', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 0, type: 'Beast',
    useProceduralArt: true, iconSymbol: '✨',
    color: '#f472b6', accent: '#fde047', glow: '#f9a8d4', stemColor: '#be185d', motif: 'kitsune',
    value: 12800000, stockPrice: 44000, weight: 1.5,
    skills: makeSkills('#f472b6', '#fef08a',
      ['Starlight Orb', 'projectile', 48, 15, 2.6, 44, 4.6, 'Homing nebula foxfire sphere'],
      ['Astral Blink', 'teleport-strike', 54, 22, 4.4, 34, 8.0, 'Vanish through stars & ambush'],
      ['Galaxy Tail Sweep', 'nova', 68, 30, 6.8, 30, 11.5, 'Nine radiant tails sweep arena'],
      ['Starlight Nine-Tails', 'transform', 78, 38, 9.0, 30, 12.2, 'Transform into glowing Celestial Fox!']
    ),
  },
  {
    id: 'shadow-wolf', name: 'Shadow Wolf', rarity: 'Legendary', tierRow: 2, spriteRow: 0, spriteCol: 0, type: 'Beast',
    useProceduralArt: true, iconSymbol: '🌙',
    color: '#1e1b4b', accent: '#38bdf8', glow: '#818cf8', stemColor: '#0f172a', motif: 'beast',
    value: 6800000, stockPrice: 32000, weight: 3.0,
    skills: makeSkills('#4338ca', '#7dd3fc',
      ['Eclipse Fang', 'dash-strike', 42, 14, 2.5, 28, 5.2, 'Shadow-step rending bite'],
      ['Moonlight Howl', 'nova', 48, 22, 4.6, 26, 9.5, 'Chilling dark moon shockwave'],
      ['Phantom Pack', 'teleport-strike', 58, 28, 6.2, 34, 8.5, 'Multi-angle shadow wolf strikes'],
      ['Fenrir Eclipse', 'transform', 70, 36, 8.6, 28, 11.5, 'Transform into giant Shadow Wolf!']
    ),
  },

  // ── 8 NEW NATURAL & ELEMENTAL FRUITS ────────────────────────────────────
  {
    id: 'solar', name: 'Solar', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 0, type: 'Elemental',
    useProceduralArt: true, iconSymbol: '☀️', elementalDodge: true,
    color: '#f59e0b', accent: '#fef08a', glow: '#fde047', stemColor: '#b45309', motif: 'star',
    value: 9500000, stockPrice: 36500, weight: 2.1,
    skills: makeSkills('#f59e0b', '#ffffff',
      ['Sun Spear', 'beam', 48, 16, 2.9, 46, 4.4, 'Blinding ray of pure daylight'],
      ['Flare Burst', 'nova', 52, 22, 4.6, 26, 9.5, 'Superheated solar corona ring'],
      ['Corona Rain', 'meteor-rain', 66, 30, 7.0, 38, 10.2, 'Mini suns raining from zenith'],
      ['Daybreak Supernova', 'sky-drop', 78, 38, 9.4, 34, 13.0, 'Colossal miniature sun impact!']
    ),
  },
  {
    id: 'void', name: 'Void', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 0, type: 'Elemental',
    useProceduralArt: true, iconSymbol: '🕳️', elementalDodge: true,
    color: '#09090b', accent: '#c084fc', glow: '#a855f7', stemColor: '#3b0764', motif: 'portal',
    value: 11800000, stockPrice: 42000, weight: 1.7,
    skills: makeSkills('#581c87', '#e879f9',
      ['Null Lance', 'beam', 50, 17, 3.0, 46, 4.8, 'Erasure beam tearing spacetime'],
      ['Singularity', 'tornado', 58, 24, 5.0, 30, 10.2, 'Black hole dragging foes together'],
      ['Event Horizon', 'teleport-strike', 66, 30, 6.8, 36, 9.0, 'Warp behind foe and collapse space'],
      ['Infinite Oblivion', 'nova', 82, 40, 9.6, 30, 13.5, 'Cataclysmic dark void implosion!']
    ),
  },
  {
    id: 'eclipse', name: 'Eclipse', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 0, type: 'Natural',
    useProceduralArt: true, iconSymbol: '🌒',
    color: '#1e1b4b', accent: '#fb923c', glow: '#f97316', stemColor: '#020617', motif: 'star',
    value: 8900000, stockPrice: 35000, weight: 2.3,
    skills: makeSkills('#312e81', '#fb923c',
      ['Dusk Blade', 'projectile', 44, 15, 2.7, 42, 4.4, 'Twin sun-moon crescent slash'],
      ['Umbra Surge', 'dash-strike', 50, 22, 4.4, 30, 6.0, 'Blinding eclipse blitz cut'],
      ['Solar Eclipse', 'freeze-dome', 62, 30, 6.8, 32, 11.0, 'Freeze foes in total darkness'],
      ['Astral Convergence', 'meteor-rain', 74, 36, 9.0, 38, 11.2, 'Black sun & fire meteors descend!']
    ),
  },
  {
    id: 'plasma', name: 'Plasma', rarity: 'Legendary', tierRow: 2, spriteRow: 0, spriteCol: 0, type: 'Elemental',
    useProceduralArt: true, iconSymbol: '⚛️', elementalDodge: true,
    color: '#ec4899', accent: '#22d3ee', glow: '#f472b6', stemColor: '#831843', motif: 'lightning',
    value: 5600000, stockPrice: 28500, weight: 3.5,
    skills: makeSkills('#ec4899', '#22d3ee',
      ['Ion Cannon', 'beam', 42, 15, 2.8, 44, 4.2, 'Focused neon plasma discharge'],
      ['Arc Chain', 'projectile', 46, 20, 4.0, 40, 4.6, 'Overcharged plasma orb volley'],
      ['Fusion Pulse', 'nova', 56, 26, 6.2, 26, 10.2, 'High-energy magnetic shockwave'],
      ['Reactor Meltdown', 'sky-drop', 68, 34, 8.6, 34, 12.0, 'Drop a superheated plasma core!']
    ),
  },
  {
    id: 'nebula', name: 'Nebula', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 0, type: 'Elemental',
    useProceduralArt: true, iconSymbol: '🌌', elementalDodge: true,
    color: '#4f46e5', accent: '#38bdf8', glow: '#a855f7', stemColor: '#1e1b4b', motif: 'star',
    value: 10500000, stockPrice: 38500, weight: 1.9,
    skills: makeSkills('#6366f1', '#f472b6',
      ['Comet Dart', 'projectile', 44, 14, 2.6, 44, 4.5, 'Streaking starlight comet bolt'],
      ['Cosmic Spiral', 'tornado', 54, 24, 4.8, 30, 9.8, 'Swirling purple stardust galaxy'],
      ['Pulsar Beam', 'beam', 64, 30, 6.6, 48, 5.2, 'Piercing deep-space gamma ray'],
      ['Star Cluster Fall', 'meteor-rain', 76, 38, 9.2, 40, 11.5, 'Rain an entire galaxy onto foes!']
    ),
  },
  {
    id: 'chrono', name: 'Chrono', rarity: 'Mythical', tierRow: 1, spriteRow: 0, spriteCol: 0, type: 'Natural',
    useProceduralArt: true, iconSymbol: '⏳',
    color: '#0ea5e9', accent: '#facc15', glow: '#7dd3fc', stemColor: '#0c4a6e', motif: 'rubik',
    value: 9400000, stockPrice: 36000, weight: 2.1,
    skills: makeSkills('#0ea5e9', '#facc15',
      ['Hour Hand', 'projectile', 42, 14, 2.6, 42, 4.2, 'Golden clock-blade slice'],
      ['Time Stop', 'freeze-dome', 52, 24, 5.4, 30, 11.0, 'Halt every enemy inside dome'],
      ['Chrono Rewind', 'teleport-strike', 58, 26, 5.8, 34, 8.2, 'Rewind space to strike foe'],
      ['Epoch Collapse', 'nova', 72, 36, 9.0, 28, 12.2, 'Shatter timelines in massive pulse!']
    ),
  },
  {
    id: 'storm', name: 'Storm', rarity: 'Legendary', tierRow: 2, spriteRow: 0, spriteCol: 0, type: 'Elemental',
    useProceduralArt: true, iconSymbol: '🌩️', elementalDodge: true,
    color: '#334155', accent: '#38bdf8', glow: '#94a3b8', stemColor: '#0f172a', motif: 'cloud',
    value: 4900000, stockPrice: 26500, weight: 4.0,
    skills: makeSkills('#475569', '#7dd3fc',
      ['Squall Strike', 'projectile', 38, 13, 2.4, 40, 4.2, 'Wind-and-rain crackling bolt'],
      ['Eye of Hurricane', 'tornado', 48, 20, 4.4, 30, 9.6, 'Huge swirling thunder cyclone'],
      ['Flash Flood', 'beam', 54, 26, 5.8, 44, 5.0, 'Charged monsoon torrent beam'],
      ['Supercell Fury', 'meteor-rain', 66, 34, 8.4, 38, 10.8, 'Relentless hail & thunder strikes!']
    ),
  },
  {
    id: 'mirage', name: 'Mirage', rarity: 'Rare', tierRow: 3, spriteRow: 0, spriteCol: 0, type: 'Natural',
    useProceduralArt: true, iconSymbol: '🪞',
    color: '#14b8a6', accent: '#fef08a', glow: '#2dd4bf', stemColor: '#115e59', motif: 'portal',
    value: 3200000, stockPrice: 19500, weight: 6.2,
    skills: makeSkills('#14b8a6', '#fde68a',
      ['Prism Shard', 'projectile', 32, 12, 2.2, 38, 4.0, 'Refracting glass light dart'],
      ['Phantom Shift', 'teleport-strike', 40, 18, 3.8, 30, 7.2, 'Blink illusion decoy strike'],
      ['Sand Mirage', 'tornado', 46, 22, 5.2, 26, 8.8, 'Shimmering desert illusion vortex'],
      ['Hall of Mirrors', 'nova', 56, 30, 7.8, 24, 10.8, 'Shatter illusions for massive burst!']
    ),
  },
];

export const FRUIT_BY_ID: Record<string, BloxFruitDef> = Object.fromEntries(
  BLOX_FRUITS.map((f) => [f.id, f])
);

// ── Iconic Blox Fruits Swords (21 Total!) ──────────────────────────────────
export const SWORDS: SwordDef[] = [
  { id: 'cutlass', name: 'Cutlass', rarity: 'Common', price: 0, damageBonus: 0, rangeBonus: 0, bladeColor: '#cbd5e1', guardColor: '#d97706', length: 2.1, desc: 'Classic pirate starter blade.' },
  { id: 'katana', name: 'Katana', rarity: 'Common', price: 1000, damageBonus: 8, rangeBonus: 0.6, bladeColor: '#e2e8f0', guardColor: '#1e293b', length: 2.45, desc: 'Crisp steel katana with swift reach.' },
  { id: 'dual-katana', name: 'Dual Katana', rarity: 'Uncommon', price: 3500, damageBonus: 16, rangeBonus: 1.0, bladeColor: '#f1f5f9', guardColor: '#0ea5e9', dual: true, length: 2.4, desc: 'Twin balanced blades for rapid combos.' },
  { id: 'iron-mace', name: 'Iron Mace', rarity: 'Rare', price: 6500, damageBonus: 26, rangeBonus: 1.2, bladeColor: '#475569', guardColor: '#facc15', length: 2.6, desc: 'Heavy studded club that crushes armor.' },
  { id: 'triple-katana', name: 'Triple Katana', rarity: 'Rare', price: 12000, damageBonus: 36, rangeBonus: 1.6, bladeColor: '#7dd3fc', guardColor: '#f43f5e', dual: true, length: 2.65, desc: 'Three-sword mastery style blades.' },
  { id: 'bisento', name: 'Bisento', rarity: 'Legendary', price: 24000, damageBonus: 54, rangeBonus: 2.4, bladeColor: '#e0f2fe', guardColor: '#facc15', length: 3.3, desc: 'Towering polearm wielded by legends.' },
  { id: 'saber', name: 'Saber', rarity: 'Legendary', price: 35000, damageBonus: 68, rangeBonus: 2.2, bladeColor: '#facc15', guardColor: '#1e293b', length: 2.9, desc: 'Shanks-inspired golden crescent blade.' },
  { id: 'pole', name: 'Pole (Thunder)', rarity: 'Mythical', price: 52000, damageBonus: 86, rangeBonus: 2.8, bladeColor: '#38bdf8', guardColor: '#facc15', length: 3.4, desc: 'Crackling Thunder God lightning staff!' },
  // Sea 2 & Sea 3 Swords
  { id: 'rengoku', name: 'Rengoku', rarity: 'Legendary', price: 62000, damageBonus: 98, rangeBonus: 2.7, bladeColor: '#ef4444', guardColor: '#facc15', length: 3.0, desc: 'Blazing crimson katana forged in flame.' },
  { id: 'shisui', name: 'Shisui', rarity: 'Legendary', price: 68000, damageBonus: 105, rangeBonus: 2.8, bladeColor: '#1e293b', guardColor: '#a855f7', length: 3.0, desc: 'Legendary black blade with purple edge.' },
  { id: 'saddi', name: 'Saddi', rarity: 'Legendary', price: 68000, damageBonus: 104, rangeBonus: 2.7, bladeColor: '#38bdf8', guardColor: '#0f172a', length: 2.95, desc: 'Swift blue-sheen wind-slicing katana.' },
  { id: 'wando', name: 'Wando', rarity: 'Legendary', price: 68000, damageBonus: 106, rangeBonus: 2.8, bladeColor: '#4ade80', guardColor: '#166534', length: 2.95, desc: 'Emerald-tempered Sea 2 master blade.' },
  { id: 'midnight-blade', name: 'Midnight Blade', rarity: 'Legendary', price: 75000, damageBonus: 112, rangeBonus: 2.9, bladeColor: '#312e81', guardColor: '#38bdf8', length: 3.1, desc: 'Spectral blade forged inside Cursed Ship.' },
  { id: 'dragon-trident', name: 'Dragon Trident', rarity: 'Legendary', price: 82000, damageBonus: 118, rangeBonus: 3.1, bladeColor: '#0ea5e9', guardColor: '#22d3ee', length: 3.45, desc: 'Tidal 3-prong polearm summoning waves.' },
  { id: 'true-triple-katana', name: 'True Triple Katana', rarity: 'Mythical', price: 115000, damageBonus: 138, rangeBonus: 3.3, bladeColor: '#a855f7', guardColor: '#facc15', dual: true, length: 3.25, desc: 'Shisui, Saddi & Wando fused as one!' },
  { id: 'spikey-trident', name: 'Spikey Trident', rarity: 'Mythical', price: 125000, damageBonus: 146, rangeBonus: 3.5, bladeColor: '#f472b6', guardColor: '#881337', length: 3.5, desc: 'Barbed crimson dough-king trident.' },
  { id: 'hallow-scythe', name: 'Hallow Scythe', rarity: 'Mythical', price: 138000, damageBonus: 158, rangeBonus: 3.6, bladeColor: '#f97316', guardColor: '#1c1917', length: 3.7, desc: 'Fiery Soul Reaper scythe of Haunted Castle.' },
  { id: 'dark-blade', name: 'Dark Blade', rarity: 'Mythical', price: 155000, damageBonus: 170, rangeBonus: 3.7, bladeColor: '#22c55e', guardColor: '#facc15', length: 3.85, desc: 'Giant emerald-flamed Supreme Great Blade!' },
  { id: 'fox-lamp', name: 'Fox Lamp', rarity: 'Mythical', price: 165000, damageBonus: 178, rangeBonus: 3.5, bladeColor: '#38bdf8', guardColor: '#f472b6', length: 3.3, desc: 'Mystic blue foxfire katana of the Shrine.' },
  { id: 'shark-anchor', name: 'Shark Anchor', rarity: 'Mythical', price: 185000, damageBonus: 192, rangeBonus: 3.6, bladeColor: '#0284c7', guardColor: '#67e8f9', length: 3.65, desc: 'Colossal oceanic sea-terror anchor blade.' },
  { id: 'cursed-dual-katana', name: 'Cursed Dual Katana', rarity: 'Mythical', price: 210000, damageBonus: 215, rangeBonus: 3.9, bladeColor: '#ef4444', guardColor: '#fde047', dual: true, length: 3.45, desc: 'Ultimate twin cursed blades of Sea 3!' },
];

export const SWORD_BY_ID: Record<string, SwordDef> = Object.fromEntries(SWORDS.map((s) => [s.id, s]));

// ── Iconic Blox Fruits Fighting Styles (12 Total!) ─────────────────────────
export const FIGHTING_STYLES: FightingStyleDef[] = [
  { id: 'combat', name: 'Combat', price: 0, damageMult: 1.0, speedMult: 1.0, color: '#cbd5e1', accent: '#64748b', desc: 'Balanced starter punches & kicks.' },
  { id: 'dark-step', name: 'Dark Step', price: 4000, damageMult: 1.24, speedMult: 1.15, color: '#f97316', accent: '#facc15', desc: 'Blazing ignited whirlwind kicks.' },
  { id: 'electric', name: 'Electric', price: 9500, damageMult: 1.4, speedMult: 1.25, color: '#38bdf8', accent: '#e0f2fe', desc: 'High-voltage lightning strikes.' },
  { id: 'water-kung-fu', name: 'Water Kung Fu', price: 16500, damageMult: 1.58, speedMult: 1.22, color: '#0ea5e9', accent: '#67e8f9', desc: 'Tidal palm bursts & surging speed.' },
  { id: 'dragon-breath', name: 'Dragon Breath', price: 28000, damageMult: 1.85, speedMult: 1.28, color: '#22c55e', accent: '#facc15', desc: 'Emerald-gold draconic claw mastery.' },
  // Sea 2 & Sea 3 Master Fighting Styles
  { id: 'superhuman', name: 'Superhuman', price: 42000, damageMult: 2.08, speedMult: 1.35, color: '#a855f7', accent: '#f8fafc', desc: 'Overcharged martial arts fusion.' },
  { id: 'death-step', name: 'Death Step', price: 54000, damageMult: 2.25, speedMult: 1.38, color: '#dc2626', accent: '#fb923c', desc: 'Hellfire vermilion kick barrage.' },
  { id: 'sharkman-karate', name: 'Sharkman Karate', price: 58000, damageMult: 2.32, speedMult: 1.4, color: '#0284c7', accent: '#67e8f9', desc: 'Abyssal tide-crushing karate palms.' },
  { id: 'electric-claw', name: 'Electric Claw', price: 66000, damageMult: 2.48, speedMult: 1.46, color: '#38bdf8', accent: '#fde047', desc: 'Blinding lightning-dash claw flurry.' },
  { id: 'dragon-talon', name: 'Dragon Talon', price: 78000, damageMult: 2.65, speedMult: 1.44, color: '#f97316', accent: '#fde047', desc: 'Emperor scorched dragon-claw style.' },
  { id: 'sanguine-art', name: 'Sanguine Art', price: 96000, damageMult: 2.9, speedMult: 1.48, color: '#be123c', accent: '#fb7185', desc: 'Crimson life-draining Leviathan art!' },
  { id: 'godhuman', name: 'Godhuman', price: 120000, damageMult: 3.2, speedMult: 1.56, color: '#fde047', accent: '#ffffff', desc: 'Absolute pinnacle of all fighting arts!' },
];

export const STYLE_BY_ID: Record<string, FightingStyleDef> = Object.fromEntries(FIGHTING_STYLES.map((s) => [s.id, s]));

// ── Iconic Accessories (12 Total, visible 3D gear on avatar!) ─────────────
export const ACCESSORIES: AccessoryDef[] = [
  { id: 'black-cape', name: 'Black Cape', price: 3000, color: '#0f172a', accent: '#334155', slot: 'cape', hpBonus: 65, dmgMult: 1.06, speedMult: 1.04, desc: 'Flowing dark pirate captain cape.' },
  { id: 'cool-shades', name: 'Cool Shades', price: 7500, color: '#09090b', accent: '#f43f5e', slot: 'glasses', hpBonus: 80, dmgMult: 1.12, speedMult: 1.08, desc: '+12% Damage & crimson flair.' },
  { id: 'swan-glasses', name: 'Swan Glasses', price: 18000, color: '#ec4899', accent: '#fdf2f8', slot: 'glasses', hpBonus: 120, dmgMult: 1.18, speedMult: 1.14, desc: 'Iconic rose shades — huge speed & power.' },
  { id: 'warrior-helmet', name: 'Warrior Helmet', price: 11000, color: '#991b1b', accent: '#facc15', slot: 'hat', hpBonus: 180, dmgMult: 1.1, speedMult: 1.0, desc: 'Roman Colosseum gladiator helm.' },
  { id: 'usoap-hat', name: "Usoap's Hat", price: 5000, color: '#92400e', accent: '#facc15', slot: 'hat', hpBonus: 60, dmgMult: 1.08, speedMult: 1.12, desc: 'Sharp marksman hat (+12% Speed).' },
  { id: 'santa-hat', name: 'Festive Crown', price: 14000, color: '#dc2626', accent: '#ffffff', slot: 'hat', hpBonus: 160, dmgMult: 1.15, speedMult: 1.1, desc: 'Royal crimson helm with fluffy trim.' },
  // Sea 2 & Sea 3 Accessories
  { id: 'hunter-cape', name: 'Hunter Cape', price: 22000, color: '#7f1d1d', accent: '#f97316', slot: 'cape', hpBonus: 260, dmgMult: 1.18, speedMult: 1.2, desc: 'Sea 3 elite bounty hunter mantle.' },
  { id: 'pale-scarf', name: 'Pale Scarf', price: 32000, color: '#f8fafc', accent: '#cbd5e1', slot: 'cape', hpBonus: 280, dmgMult: 1.25, speedMult: 1.18, desc: 'Dough Prince scarf (+25% Damage!).' },
  { id: 'valkyrie-helm', name: 'Valkyrie Helm', price: 42000, color: '#facc15', accent: '#38bdf8', slot: 'hat', hpBonus: 360, dmgMult: 1.22, speedMult: 1.16, desc: 'Winged golden helm of Sea 3 legends.' },
  { id: 'dark-coat', name: 'Dark Coat', price: 52000, color: '#09090b', accent: '#a855f7', slot: 'cape', hpBonus: 420, dmgMult: 1.28, speedMult: 1.22, desc: 'Emperor cloak pulsing dark energy!' },
  { id: 'kitsune-ribbon', name: 'Kitsune Ribbon', price: 58000, color: '#38bdf8', accent: '#f472b6', slot: 'cape', hpBonus: 380, dmgMult: 1.26, speedMult: 1.32, desc: 'Blazing foxfire sash (+32% Speed!).' },
  { id: 'leviathan-crown', name: 'Leviathan Crown', price: 68000, color: '#0284c7', accent: '#a5f3fc', slot: 'hat', hpBonus: 500, dmgMult: 1.32, speedMult: 1.22, desc: 'Mythic sea-king crown forged in ice!' },
];

export const ACCESSORY_BY_ID: Record<string, AccessoryDef> = Object.fromEntries(ACCESSORIES.map((a) => [a.id, a]));

export const BLOX_CODES: Record<string, { beli: number; fragments: number; xp: number; label: string }> = {
  SUB2GAMER: { beli: 5000, fragments: 250, xp: 400, label: '+$5,000 Beli · +250 Fragments · +400 XP' },
  KITSUNE: { beli: 12000, fragments: 400, xp: 800, label: '+$12,000 Beli · +400 Fragments · +800 XP' },
  DRAGON2026: { beli: 20000, fragments: 600, xp: 1200, label: '+$20,000 Beli · +600 Fragments · +1,200 XP' },
  FREESPIN: { beli: 3500, fragments: 150, xp: 300, label: '+$3,500 Beli · +150 Fragments · +300 XP' },
  BLOXKING: { beli: 35000, fragments: 1000, xp: 2000, label: '+$35,000 Beli · +1,000 Fragments · +2,000 XP' },
  SEA2KING: { beli: 45000, fragments: 1200, xp: 3000, label: '+$45,000 Beli · +1,200 Fragments · +3,000 XP' },
  SEA3GOD: { beli: 85000, fragments: 2000, xp: 5500, label: '+$85,000 Beli · +2,000 Fragments · +5,500 XP' },
  BEASTPACK: { beli: 55000, fragments: 1500, xp: 2800, label: '+$55,000 Beli · +1,500 Fragments · +2,800 XP' },
  NEWFRUITS: { beli: 40000, fragments: 1000, xp: 2200, label: '+$40,000 Beli · +1,000 Fragments · +2,200 XP' },
  DRACORACE: { beli: 50000, fragments: 1600, xp: 2600, label: '+$50,000 Beli · +1,600 Fragments · +2,600 XP' },
  ALLSWORDS: { beli: 120000, fragments: 2500, xp: 4000, label: '+$120,000 Beli · +2,500 Fragments · +4,000 XP' },
};

export function getBountyTitle(bounty: number): string {
  if (bounty >= 10000000) return 'Pirate King';
  if (bounty >= 2500000) return 'Emperor of the Sea';
  if (bounty >= 1000000) return 'Warlord';
  if (bounty >= 300000) return 'Supernova';
  if (bounty >= 100000) return 'Corsair';
  if (bounty >= 25000) return 'Pirate';
  return 'Rookie';
}

export const RACES: RaceDef[] = [
  { id: 'human', name: 'Human', rarity: 'Common', weight: 28, color: '#94a3b8', accent: '#facc15', buffs: '+12% All Damage', speedMult: 1.0, jumpMult: 1.0, damageMult: 1.12, defenseMult: 1.0, swimImmune: false, lifesteal: 0, energyRegenMult: 1.0, maxAirJumps: 1 },
  { id: 'shark', name: 'Shark', rarity: 'Common', weight: 20, color: '#0284c7', accent: '#38bdf8', buffs: 'Swim Immune · -25% Damage Taken', speedMult: 1.02, jumpMult: 1.0, damageMult: 1.0, defenseMult: 0.75, swimImmune: true, lifesteal: 0, energyRegenMult: 1.05, maxAirJumps: 1 },
  { id: 'angel', name: 'Angel', rarity: 'Common', weight: 18, color: '#fef08a', accent: '#ffffff', buffs: 'Triple Air Jump · Higher Leap', speedMult: 1.05, jumpMult: 1.24, damageMult: 1.0, defenseMult: 0.94, swimImmune: false, lifesteal: 0, energyRegenMult: 1.15, maxAirJumps: 3 },
  { id: 'rabbit', name: 'Rabbit', rarity: 'Common', weight: 18, color: '#f8fafc', accent: '#f472b6', buffs: '+40% Move & Dash Speed', speedMult: 1.4, jumpMult: 1.12, damageMult: 1.0, defenseMult: 1.0, swimImmune: false, lifesteal: 0, energyRegenMult: 1.15, maxAirJumps: 2 },
  { id: 'cyborg', name: 'Cyborg', rarity: 'Rare', weight: 12, color: '#38bdf8', accent: '#e879f9', buffs: '+18% Defense · +45% Energy Regen', speedMult: 1.08, jumpMult: 1.05, damageMult: 1.08, defenseMult: 0.82, swimImmune: false, lifesteal: 0, energyRegenMult: 1.45, maxAirJumps: 2 },
  { id: 'ghoul', name: 'Ghoul', rarity: 'Rare', weight: 10, color: '#ef4444', accent: '#a855f7', buffs: '14% Life Leech · +22% Speed', speedMult: 1.22, jumpMult: 1.08, damageMult: 1.1, defenseMult: 0.92, swimImmune: false, lifesteal: 0.14, energyRegenMult: 1.2, maxAirJumps: 2 },
  // 6 NEW RACES (12 Total!)
  { id: 'draco', name: 'Draco', rarity: 'Legendary', weight: 7, color: '#16a34a', accent: '#facc15', buffs: 'Dragon Wings · +28% DMG · 4 Air Jumps', speedMult: 1.26, jumpMult: 1.26, damageMult: 1.28, defenseMult: 0.84, swimImmune: false, lifesteal: 0.06, energyRegenMult: 1.35, maxAirJumps: 4 },
  { id: 'oni', name: 'Oni', rarity: 'Legendary', weight: 7, color: '#dc2626', accent: '#fde047', buffs: 'Demon Horns · +35% DMG · -20% Taken', speedMult: 1.16, jumpMult: 1.12, damageMult: 1.35, defenseMult: 0.8, swimImmune: false, lifesteal: 0.08, energyRegenMult: 1.25, maxAirJumps: 2 },
  { id: 'leviathan', name: 'Leviathan', rarity: 'Legendary', weight: 7, color: '#0369a1', accent: '#67e8f9', buffs: 'Swim Immune · -38% Taken · +20% DMG', speedMult: 1.18, jumpMult: 1.1, damageMult: 1.2, defenseMult: 0.62, swimImmune: true, lifesteal: 0.06, energyRegenMult: 1.35, maxAirJumps: 2 },
  { id: 'celestial', name: 'Celestial', rarity: 'Legendary', weight: 6, color: '#fef08a', accent: '#38bdf8', buffs: 'Radiant Halo · 5 Air Jumps · +65% Energy', speedMult: 1.32, jumpMult: 1.35, damageMult: 1.24, defenseMult: 0.82, swimImmune: false, lifesteal: 0.08, energyRegenMult: 1.65, maxAirJumps: 5 },
  { id: 'vampire', name: 'Vampire', rarity: 'Rare', weight: 9, color: '#881337', accent: '#f43f5e', buffs: 'Bat Wings · 24% Life Leech · +32% Speed', speedMult: 1.32, jumpMult: 1.18, damageMult: 1.18, defenseMult: 0.88, swimImmune: false, lifesteal: 0.24, energyRegenMult: 1.3, maxAirJumps: 3 },
  { id: 'titan', name: 'Titan', rarity: 'Legendary', weight: 7, color: '#f59e0b', accent: '#e2e8f0', buffs: 'Colossal Armor · -34% Taken · +32% DMG', speedMult: 1.08, jumpMult: 1.12, damageMult: 1.32, defenseMult: 0.66, swimImmune: false, lifesteal: 0.04, energyRegenMult: 1.2, maxAirJumps: 2 },
];

export const RACE_BY_ID: Record<RaceId, RaceDef> = Object.fromEntries(RACES.map((r) => [r.id, r])) as Record<RaceId, RaceDef>;

export const BOATS: BoatDef[] = [
  { id: 'dinghy', name: 'Dinghy', price: 0, speed: 28, turnSpeed: 2.35, hullColor: '#854d27', trimColor: '#ca8a04', sailColor: '#f8fafc', lanternColor: '#fde047', size: 1.0, desc: 'Classic starter boat with billowing sail.' },
  { id: 'sloop', name: 'Sloop', price: 1500, speed: 38, turnSpeed: 2.15, hullColor: '#6b3416', trimColor: '#f59e0b', sailColor: '#fef3c7', lanternColor: '#fb923c', size: 1.32, desc: 'Fast merchant ship built for island hopping.' },
  { id: 'brigantine', name: 'Brigantine', price: 7500, speed: 48, turnSpeed: 1.95, hullColor: '#3f2213', trimColor: '#facc15', sailColor: '#e0f2fe', lanternColor: '#38bdf8', size: 1.65, desc: 'Twin-mast pirate cruiser with gilded bow.' },
  { id: 'miracle', name: 'Miracle Ship', price: 22000, speed: 60, turnSpeed: 2.45, hullColor: '#1e1b4b', trimColor: '#facc15', sailColor: '#fdf4ff', lanternColor: '#c084fc', size: 1.85, desc: 'Mythical flagship cutting cleanly through waves.' },
  // 5 NEW BOATS
  { id: 'lantern', name: 'Lantern Boat', price: 32000, speed: 68, turnSpeed: 2.6, hullColor: '#7c2d12', trimColor: '#fde047', sailColor: '#ffedd5', lanternColor: '#fb923c', size: 1.45, desc: 'Glowing spirit lantern skimmer built for speed.' },
  { id: 'guardian', name: 'Guardian Ship', price: 46000, speed: 74, turnSpeed: 2.35, hullColor: '#0f172a', trimColor: '#38bdf8', sailColor: '#e0f2fe', lanternColor: '#0ea5e9', size: 2.0, desc: 'Armored Sea 2 naval cruiser.' },
  { id: 'beast-hunter', name: 'Beast Hunter', price: 64000, speed: 82, turnSpeed: 2.4, hullColor: '#1e293b', trimColor: '#ef4444', sailColor: '#fee2e2', lanternColor: '#f97316', size: 2.15, desc: 'Heavy Sea Beast & Leviathan war galley!' },
  { id: 'kitsune-shrine', name: 'Kitsune Shrine Vessel', price: 82000, speed: 92, turnSpeed: 2.75, hullColor: '#1e1b4b', trimColor: '#38bdf8', sailColor: '#fdf2f8', lanternColor: '#f472b6', size: 1.95, desc: 'Azure foxfire vessel gliding over waves.' },
  { id: 'celestial-galleon', name: 'Celestial Galleon', price: 110000, speed: 105, turnSpeed: 2.8, hullColor: '#451a03', trimColor: '#facc15', sailColor: '#fef9c3', lanternColor: '#fde047', size: 2.35, desc: 'Radiant golden flagship of Sea 3 emperors!' },
];

export const BOAT_BY_ID: Record<string, BoatDef> = Object.fromEntries(BOATS.map((b) => [b.id, b]));

export const SEA_INFO: Record<1 | 2 | 3, {
  id: 1 | 2 | 3;
  name: string;
  subtitle: string;
  levelRange: string;
  oceanColor: string;
  fogColor: string;
  skyTop: string;
  skyHorizon: string;
  accent: string;
}> = {
  1: {
    id: 1,
    name: 'First Sea',
    subtitle: 'East Blue Archipelago',
    levelRange: 'Lv. 1–700',
    oceanColor: '#0f73b8',
    fogColor: '#90d0ff',
    skyTop: '#1666c9',
    skyHorizon: '#a8e4ff',
    accent: '#38bdf8',
  },
  2: {
    id: 2,
    name: 'Second Sea',
    subtitle: 'Dressrosa & Cursed Waters',
    levelRange: 'Lv. 700–1500',
    oceanColor: '#0d5e85',
    fogColor: '#84b8cc',
    skyTop: '#312e81',
    skyHorizon: '#fda4af',
    accent: '#f472b6',
  },
  3: {
    id: 3,
    name: 'Third Sea',
    subtitle: 'Emperors of the New World',
    levelRange: 'Lv. 1500–2550',
    oceanColor: '#172554',
    fogColor: '#6d5e8f',
    skyTop: '#0f172a',
    skyHorizon: '#fb923c',
    accent: '#facc15',
  },
};

export const ISLANDS: IslandDef[] = [
  {
    id: 'starter', name: 'Pirate Starter', theme: 'starter',
    x: 0, z: 0, y: 2.6, radius: 60, levelRange: 'Lv. 1–10', recommendedLevel: 1,
    groundColor: '#56a844', beachColor: '#f2d9a0', cliffColor: '#786652', accentColor: '#ef4444',
    dockAngle: Math.PI * 0.5,
    hasFruitDealer: true, hasBoatDealer: true, hasRaceDealer: true, hasSwordDealer: true, hasStyleTeacher: true,
    questKills: 4, questRewardXp: 150, questRewardBeli: 850,
    enemy: { id: 'bandit', name: 'Bandit', level: 5, hp: 90, damage: 9, xp: 48, beli: 160, bounty: 800, bodyColor: '#b91c1c', accentColor: '#fde68a', scale: 1.0, count: 6 },
  },
  {
    id: 'jungle', name: 'Jungle', theme: 'jungle',
    x: -172, z: -130, y: 3.2, radius: 62, levelRange: 'Lv. 15–30', recommendedLevel: 15,
    groundColor: '#2f8a39', beachColor: '#ecd297', cliffColor: '#696254', accentColor: '#f59e0b',
    dockAngle: Math.PI * 0.25,
    hasFruitDealer: true, hasBoatDealer: true,
    questKills: 4, questRewardXp: 290, questRewardBeli: 1400,
    enemy: { id: 'monkey', name: 'Monkey', level: 18, hp: 160, damage: 14, xp: 85, beli: 290, bounty: 1600, bodyColor: '#78350f', accentColor: '#f59e0b', scale: 0.96, count: 6 },
    boss: { id: 'gorilla-king', name: 'Gorilla King', level: 25, hp: 560, damage: 24, xp: 360, beli: 2000, bounty: 12000, isBoss: true, bodyColor: '#27272a', accentColor: '#facc15', scale: 1.7, count: 1 },
  },
  {
    id: 'pirate-village', name: 'Pirate Village', theme: 'pirate',
    x: 188, z: -124, y: 2.8, radius: 58, levelRange: 'Lv. 30–55', recommendedLevel: 30,
    groundColor: '#5da14a', beachColor: '#ebd29d', cliffColor: '#736556', accentColor: '#dc2626',
    dockAngle: Math.PI * 0.72,
    hasBoatDealer: true, hasSwordDealer: true, hasStyleTeacher: true,
    questKills: 5, questRewardXp: 480, questRewardBeli: 2100,
    enemy: { id: 'pirate', name: 'Pirate', level: 35, hp: 250, damage: 18, xp: 135, beli: 450, bounty: 2800, bodyColor: '#1d4ed8', accentColor: '#ef4444', scale: 1.05, count: 6 },
    boss: { id: 'clown-boss', name: 'Bobby the Clown', level: 55, hp: 900, damage: 30, xp: 640, beli: 3400, bounty: 22000, isBoss: true, bodyColor: '#dc2626', accentColor: '#38bdf8', scale: 1.55, count: 1 },
  },
  {
    id: 'desert', name: 'Desert', theme: 'desert',
    x: 284, z: 105, y: 2.9, radius: 66, levelRange: 'Lv. 60–90', recommendedLevel: 60,
    groundColor: '#e5b869', beachColor: '#f3d89c', cliffColor: '#b58040', accentColor: '#d97706',
    dockAngle: Math.PI,
    hasBoatDealer: true,
    questKills: 5, questRewardXp: 760, questRewardBeli: 3100,
    enemy: { id: 'desert-bandit', name: 'Desert Bandit', level: 65, hp: 380, damage: 24, xp: 205, beli: 650, bounty: 4200, bodyColor: '#b45309', accentColor: '#fef3c7', scale: 1.05, count: 6 },
  },
  {
    id: 'frozen', name: 'Frozen Village', theme: 'frozen',
    x: -32, z: -326, y: 3.8, radius: 60, levelRange: 'Lv. 90–120', recommendedLevel: 90,
    groundColor: '#eaf6ff', beachColor: '#cae6fc', cliffColor: '#5f91be', accentColor: '#0ea5e9',
    dockAngle: Math.PI * 0.5,
    hasBoatDealer: true, hasRaceDealer: true, hasStyleTeacher: true,
    questKills: 5, questRewardXp: 1120, questRewardBeli: 4300,
    enemy: { id: 'snow-bandit', name: 'Snow Bandit', level: 95, hp: 540, damage: 30, xp: 290, beli: 900, bounty: 6500, bodyColor: '#0284c7', accentColor: '#f0f9ff', scale: 1.08, count: 6 },
    boss: { id: 'yeti-boss', name: 'Yeti Boss', level: 110, hp: 1650, damage: 42, xp: 1020, beli: 5800, bounty: 42000, isBoss: true, bodyColor: '#e0f2fe', accentColor: '#38bdf8', scale: 1.88, count: 1 },
  },
  {
    id: 'marine-fortress', name: 'Marine Fortress', theme: 'marine',
    x: 165, z: 256, y: 3.4, radius: 64, levelRange: 'Lv. 120–150', recommendedLevel: 120,
    groundColor: '#8193a5', beachColor: '#ded0b2', cliffColor: '#475569', accentColor: '#2563eb',
    dockAngle: -Math.PI * 0.72,
    hasBoatDealer: true, hasSwordDealer: true,
    questKills: 5, questRewardXp: 1520, questRewardBeli: 5700,
    enemy: { id: 'marine', name: 'Petty Officer', level: 125, hp: 760, damage: 36, xp: 400, beli: 1250, bounty: 9500, bodyColor: '#f8fafc', accentColor: '#1d4ed8', scale: 1.06, count: 6 },
    boss: { id: 'vice-admiral', name: 'Vice Admiral', level: 140, hp: 2200, damage: 50, xp: 1450, beli: 7800, bounty: 65000, isBoss: true, bodyColor: '#1e3a8a', accentColor: '#facc15', scale: 1.65, count: 1 },
  },
  {
    id: 'skylands', name: 'Skylands', theme: 'sky',
    x: -298, z: 42, y: 14.5, radius: 62, levelRange: 'Lv. 150–200', recommendedLevel: 150,
    groundColor: '#ffffff', beachColor: '#e0f2fe', cliffColor: '#cbd5e1', accentColor: '#facc15',
    dockAngle: 0,
    hasFruitDealer: true, hasStyleTeacher: true,
    questKills: 5, questRewardXp: 2150, questRewardBeli: 7500,
    enemy: { id: 'sky-bandit', name: 'Sky Bandit', level: 155, hp: 960, damage: 42, xp: 540, beli: 1600, bounty: 14000, bodyColor: '#eab308', accentColor: '#ffffff', scale: 1.08, count: 6 },
    boss: { id: 'thunder-god', name: 'Thunder God', level: 200, hp: 3100, damage: 64, xp: 2300, beli: 12000, bounty: 110000, isBoss: true, bodyColor: '#38bdf8', accentColor: '#fde047', scale: 1.78, count: 1 },
  },
  {
    id: 'colosseum', name: 'Colosseum', theme: 'colosseum',
    x: -192, z: 252, y: 3.2, radius: 59, levelRange: 'Lv. 225–275', recommendedLevel: 225,
    groundColor: '#d1ad72', beachColor: '#ead6ac', cliffColor: '#8d7355', accentColor: '#ef4444',
    dockAngle: -Math.PI * 0.25,
    hasSwordDealer: true,
    questKills: 5, questRewardXp: 2800, questRewardBeli: 9800,
    enemy: { id: 'gladiator', name: 'Gladiator', level: 250, hp: 1350, damage: 52, xp: 740, beli: 2250, bounty: 22000, bodyColor: '#7f1d1d', accentColor: '#fbbf24', scale: 1.12, count: 6 },
  },
  {
    id: 'magma-village', name: 'Magma Village', theme: 'magma',
    x: -344, z: -258, y: 3.6, radius: 64, levelRange: 'Lv. 300–375', recommendedLevel: 300,
    groundColor: '#3f2c2c', beachColor: '#5c4138', cliffColor: '#231717', accentColor: '#f97316',
    dockAngle: Math.PI * 0.22,
    hasBoatDealer: true,
    questKills: 5, questRewardXp: 3850, questRewardBeli: 13500,
    enemy: { id: 'military-soldier', name: 'Magma Guard', level: 325, hp: 1850, damage: 64, xp: 1020, beli: 3000, bounty: 32000, bodyColor: '#1c1917', accentColor: '#f97316', scale: 1.12, count: 6 },
    boss: { id: 'magma-admiral', name: 'Magma Admiral', level: 360, hp: 4600, damage: 78, xp: 3500, beli: 17500, bounty: 165000, isBoss: true, bodyColor: '#7c2d12', accentColor: '#facc15', scale: 1.85, count: 1 },
  },
  {
    id: 'fountain-city', name: 'Fountain City', theme: 'fountain',
    x: 282, z: -310, y: 3.4, radius: 66, levelRange: 'Lv. 625–700', recommendedLevel: 600,
    groundColor: '#66b06e', beachColor: '#e3dbc7', cliffColor: '#64748b', accentColor: '#38bdf8',
    dockAngle: Math.PI * 0.65,
    hasFruitDealer: true, hasBoatDealer: true, hasRaceDealer: true, hasSwordDealer: true, hasStyleTeacher: true,
    questKills: 5, questRewardXp: 5900, questRewardBeli: 21500,
    enemy: { id: 'galley-pirate', name: 'Galley Captain', level: 650, hp: 2800, damage: 82, xp: 1700, beli: 4800, bounty: 52000, bodyColor: '#0f172a', accentColor: '#38bdf8', scale: 1.15, count: 6 },
    boss: { id: 'cyborg-boss', name: 'Cyborg King', level: 700, hp: 6800, damage: 98, xp: 5500, beli: 26000, bounty: 280000, isBoss: true, bodyColor: '#0ea5e9', accentColor: '#f43f5e', scale: 1.92, count: 1 },
  },

  // ── SECOND SEA (6 Islands · Lv. 700–1500) ───────────────────────────────
  {
    id: 'kingdom-of-rose', name: 'Kingdom of Rose', theme: 'colosseum', sea: 2,
    x: 0, z: 0, y: 2.8, radius: 66, levelRange: 'Lv. 700–850', recommendedLevel: 700,
    groundColor: '#84cc16', beachColor: '#fde68a', cliffColor: '#78716c', accentColor: '#ec4899',
    dockAngle: Math.PI * 0.5,
    hasFruitDealer: true, hasBoatDealer: true, hasRaceDealer: true, hasSwordDealer: true, hasStyleTeacher: true,
    questKills: 5, questRewardXp: 7800, questRewardBeli: 28000,
    enemy: { id: 'raider', name: 'Rose Raider', level: 725, hp: 3200, damage: 92, xp: 2200, beli: 6200, bounty: 68000, bodyColor: '#be185d', accentColor: '#facc15', scale: 1.12, count: 6 },
    boss: { id: 'jeremy-boss', name: 'Jeremy', level: 850, hp: 8500, damage: 112, xp: 7500, beli: 34000, bounty: 360000, isBoss: true, bodyColor: '#ec4899', accentColor: '#f8fafc', scale: 1.75, count: 1 },
  },
  {
    id: 'green-zone', name: 'Green Zone', theme: 'jungle', sea: 2,
    x: -182, z: -136, y: 3.4, radius: 64, levelRange: 'Lv. 875–950', recommendedLevel: 875,
    groundColor: '#15803d', beachColor: '#d9f99d', cliffColor: '#3f6212', accentColor: '#4ade80',
    dockAngle: Math.PI * 0.25,
    hasBoatDealer: true, hasSwordDealer: true,
    questKills: 5, questRewardXp: 9600, questRewardBeli: 34000,
    enemy: { id: 'marine-lt', name: 'Marine Lieutenant', level: 875, hp: 3900, damage: 106, xp: 2800, beli: 7800, bounty: 82000, bodyColor: '#166534', accentColor: '#facc15', scale: 1.12, count: 6 },
    boss: { id: 'fajita-boss', name: 'Fajita', level: 925, hp: 10200, damage: 124, xp: 9200, beli: 42000, bounty: 440000, isBoss: true, bodyColor: '#581c87', accentColor: '#c084fc', scale: 1.82, count: 1 },
  },
  {
    id: 'hot-and-cold', name: 'Hot & Cold', theme: 'magma', sea: 2,
    x: 196, z: -128, y: 3.6, radius: 66, levelRange: 'Lv. 1100–1250', recommendedLevel: 1100,
    groundColor: '#7c2d12', beachColor: '#bae6fd', cliffColor: '#1c1917', accentColor: '#38bdf8',
    dockAngle: Math.PI * 0.72,
    hasFruitDealer: true, hasBoatDealer: true, hasStyleTeacher: true,
    questKills: 5, questRewardXp: 12400, questRewardBeli: 42000,
    enemy: { id: 'lava-pirate', name: 'Lava Pirate', level: 1175, hp: 4900, damage: 122, xp: 3600, beli: 9600, bounty: 105000, bodyColor: '#ea580c', accentColor: '#38bdf8', scale: 1.15, count: 6 },
    boss: { id: 'smoke-admiral', name: 'Smoke Admiral', level: 1150, hp: 13000, damage: 140, xp: 11800, beli: 52000, bounty: 560000, isBoss: true, bodyColor: '#cbd5e1', accentColor: '#f97316', scale: 1.88, count: 1 },
  },
  {
    id: 'cursed-ship', name: 'Cursed Ship', theme: 'pirate', sea: 2,
    x: 264, z: 138, y: 3.2, radius: 60, levelRange: 'Lv. 1250–1325', recommendedLevel: 1250,
    groundColor: '#1e1b4b', beachColor: '#312e81', cliffColor: '#09090b', accentColor: '#a855f7',
    dockAngle: Math.PI,
    hasSwordDealer: true, hasRaceDealer: true,
    questKills: 5, questRewardXp: 14800, questRewardBeli: 49000,
    enemy: { id: 'ship-deckhand', name: 'Ship Deckhand', level: 1250, hp: 5600, damage: 134, xp: 4200, beli: 11500, bounty: 130000, bodyColor: '#312e81', accentColor: '#e879f9', scale: 1.14, count: 6 },
    boss: { id: 'cursed-captain', name: 'Cursed Captain', level: 1325, hp: 15800, damage: 156, xp: 14600, beli: 64000, bounty: 720000, isBoss: true, bodyColor: '#0f172a', accentColor: '#38bdf8', scale: 1.95, count: 1 },
  },
  {
    id: 'ice-castle', name: 'Ice Castle', theme: 'frozen', sea: 2,
    x: -24, z: -318, y: 4.0, radius: 65, levelRange: 'Lv. 1350–1425', recommendedLevel: 1350,
    groundColor: '#e0f2fe', beachColor: '#bae6fd', cliffColor: '#0369a1', accentColor: '#0ea5e9',
    dockAngle: Math.PI * 0.5,
    hasBoatDealer: true, hasStyleTeacher: true,
    questKills: 5, questRewardXp: 17500, questRewardBeli: 58000,
    enemy: { id: 'arctic-warrior', name: 'Arctic Warrior', level: 1350, hp: 6400, damage: 148, xp: 5000, beli: 13500, bounty: 160000, bodyColor: '#0284c7', accentColor: '#f8fafc', scale: 1.14, count: 6 },
    boss: { id: 'awakened-ice', name: 'Awakened Ice Admiral', level: 1400, hp: 18500, damage: 172, xp: 17500, beli: 76000, bounty: 880000, isBoss: true, bodyColor: '#38bdf8', accentColor: '#facc15', scale: 1.95, count: 1 },
  },
  {
    id: 'forgotten-island', name: 'Forgotten Island', theme: 'fountain', sea: 2,
    x: -188, z: 224, y: 3.4, radius: 64, levelRange: 'Lv. 1425–1500', recommendedLevel: 1425,
    groundColor: '#0f766e', beachColor: '#99f6e4', cliffColor: '#134e4a', accentColor: '#2dd4bf',
    dockAngle: -Math.PI * 0.25,
    hasFruitDealer: true, hasBoatDealer: true, hasRaceDealer: true, hasSwordDealer: true,
    questKills: 5, questRewardXp: 21000, questRewardBeli: 70000,
    enemy: { id: 'sea-soldier', name: 'Sea Soldier', level: 1425, hp: 7200, damage: 160, xp: 5900, beli: 15800, bounty: 190000, bodyColor: '#0f766e', accentColor: '#facc15', scale: 1.16, count: 6 },
    boss: { id: 'tide-keeper', name: 'Tide Keeper', level: 1475, hp: 22000, damage: 186, xp: 22000, beli: 92000, bounty: 1100000, isBoss: true, bodyColor: '#0284c7', accentColor: '#22d3ee', scale: 2.02, count: 1 },
  },

  // ── THIRD SEA (6 Islands · Lv. 1500–2550) ───────────────────────────────
  {
    id: 'port-town', name: 'Port Town', theme: 'starter', sea: 3,
    x: 0, z: 0, y: 2.8, radius: 66, levelRange: 'Lv. 1500–1575', recommendedLevel: 1500,
    groundColor: '#d97706', beachColor: '#fef3c7', cliffColor: '#78350f', accentColor: '#facc15',
    dockAngle: Math.PI * 0.5,
    hasFruitDealer: true, hasBoatDealer: true, hasRaceDealer: true, hasSwordDealer: true, hasStyleTeacher: true,
    questKills: 5, questRewardXp: 26000, questRewardBeli: 85000,
    enemy: { id: 'pirate-millionaire', name: 'Pirate Millionaire', level: 1500, hp: 8400, damage: 178, xp: 7200, beli: 19500, bounty: 240000, bodyColor: '#b45309', accentColor: '#fde047', scale: 1.16, count: 6 },
    boss: { id: 'stone-boss', name: 'Stone', level: 1550, hp: 26000, damage: 205, xp: 26500, beli: 115000, bounty: 1350000, isBoss: true, bodyColor: '#78716c', accentColor: '#f43f5e', scale: 1.98, count: 1 },
  },
  {
    id: 'hydra-island', name: 'Hydra Island', theme: 'jungle', sea: 3,
    x: -194, z: -148, y: 3.8, radius: 68, levelRange: 'Lv. 1575–1675', recommendedLevel: 1575,
    groundColor: '#16a34a', beachColor: '#fce7f3', cliffColor: '#14532d', accentColor: '#f472b6',
    dockAngle: Math.PI * 0.25,
    hasBoatDealer: true, hasSwordDealer: true,
    questKills: 5, questRewardXp: 32000, questRewardBeli: 105000,
    enemy: { id: 'dragon-crew', name: 'Dragon Crew Warrior', level: 1600, hp: 9600, damage: 196, xp: 8800, beli: 23500, bounty: 300000, bodyColor: '#15803d', accentColor: '#f472b6', scale: 1.18, count: 6 },
    boss: { id: 'island-empress', name: 'Island Empress', level: 1675, hp: 31000, damage: 224, xp: 32000, beli: 140000, bounty: 1650000, isBoss: true, bodyColor: '#be185d', accentColor: '#fde047', scale: 1.96, count: 1 },
  },
  {
    id: 'great-tree', name: 'Great Tree', theme: 'sky', sea: 3,
    x: 204, z: -144, y: 9.0, radius: 66, levelRange: 'Lv. 1700–1775', recommendedLevel: 1700,
    groundColor: '#22c55e', beachColor: '#fef9c3', cliffColor: '#713f12', accentColor: '#4ade80',
    dockAngle: Math.PI * 0.72,
    hasFruitDealer: true, hasStyleTeacher: true,
    questKills: 5, questRewardXp: 39000, questRewardBeli: 128000,
    enemy: { id: 'marine-commodore', name: 'Marine Commodore', level: 1700, hp: 11200, damage: 215, xp: 10500, beli: 28000, bounty: 380000, bodyColor: '#0284c7', accentColor: '#f8fafc', scale: 1.18, count: 6 },
    boss: { id: 'kilo-admiral', name: 'Kilo Admiral', level: 1750, hp: 36500, damage: 245, xp: 38000, beli: 168000, bounty: 2000000, isBoss: true, bodyColor: '#eab308', accentColor: '#38bdf8', scale: 2.0, count: 1 },
  },
  {
    id: 'floating-turtle', name: 'Floating Turtle', theme: 'fountain', sea: 3,
    x: -292, z: 124, y: 5.5, radius: 70, levelRange: 'Lv. 1775–1975', recommendedLevel: 1775,
    groundColor: '#65a30d', beachColor: '#ecfccb', cliffColor: '#365314', accentColor: '#facc15',
    dockAngle: 0,
    hasFruitDealer: true, hasBoatDealer: true, hasRaceDealer: true, hasSwordDealer: true, hasStyleTeacher: true,
    questKills: 5, questRewardXp: 48000, questRewardBeli: 155000,
    enemy: { id: 'mythological-pirate', name: 'Mythological Pirate', level: 1850, hp: 13200, damage: 238, xp: 12800, beli: 34000, bounty: 480000, bodyColor: '#3f6212', accentColor: '#fde047', scale: 1.2, count: 6 },
    boss: { id: 'captain-elephant', name: 'Captain Elephant', level: 1875, hp: 44000, damage: 270, xp: 48000, beli: 210000, bounty: 2500000, isBoss: true, bodyColor: '#475569', accentColor: '#f97316', scale: 2.15, count: 1 },
  },
  {
    id: 'haunted-castle', name: 'Haunted Castle', theme: 'magma', sea: 3,
    x: 244, z: 218, y: 3.6, radius: 66, levelRange: 'Lv. 1975–2075', recommendedLevel: 1975,
    groundColor: '#27272a', beachColor: '#52525b', cliffColor: '#09090b', accentColor: '#f97316',
    dockAngle: -Math.PI * 0.72,
    hasSwordDealer: true, hasRaceDealer: true,
    questKills: 5, questRewardXp: 58000, questRewardBeli: 185000,
    enemy: { id: 'reborn-skeleton', name: 'Reborn Skeleton', level: 1975, hp: 15600, damage: 262, xp: 15500, beli: 42000, bounty: 620000, bodyColor: '#e2e8f0', accentColor: '#f97316', scale: 1.18, count: 6 },
    boss: { id: 'soul-reaper', name: 'Soul Reaper', level: 2050, hp: 54000, damage: 300, xp: 60000, beli: 265000, bounty: 3200000, isBoss: true, bodyColor: '#09090b', accentColor: '#f97316', scale: 2.18, count: 1 },
  },
  {
    id: 'tiki-outpost', name: 'Tiki Outpost', theme: 'colosseum', sea: 3,
    x: 12, z: -332, y: 4.0, radius: 70, levelRange: 'Lv. 2450–2550', recommendedLevel: 2450,
    groundColor: '#b45309', beachColor: '#fde68a', cliffColor: '#451a03', accentColor: '#38bdf8',
    dockAngle: Math.PI * 0.5,
    hasFruitDealer: true, hasBoatDealer: true, hasRaceDealer: true, hasSwordDealer: true, hasStyleTeacher: true,
    questKills: 5, questRewardXp: 78000, questRewardBeli: 260000,
    enemy: { id: 'isle-champion', name: 'Isle Champion', level: 2475, hp: 20000, damage: 315, xp: 21000, beli: 58000, bounty: 880000, bodyColor: '#7c2d12', accentColor: '#38bdf8', scale: 1.24, count: 6 },
    boss: { id: 'leviathan-king', name: 'Tyrant of the Skies', level: 2550, hp: 72000, damage: 360, xp: 85000, beli: 380000, bounty: 5000000, isBoss: true, bodyColor: '#1e1b4b', accentColor: '#facc15', scale: 2.35, count: 1 },
  },
];

export const ISLAND_BY_ID: Record<string, IslandDef> = Object.fromEntries(ISLANDS.map((i) => [i.id, i]));

export function getIslandsForSea(sea: 1 | 2 | 3): IslandDef[] {
  return ISLANDS.filter((i) => (i.sea ?? 1) === sea);
}

export function getDealerStock(): BloxFruitDef[] {
  // Featured rotating stock across classics + new Mythical/Beast additions!
  return [
    FRUIT_BY_ID.rocket,
    FRUIT_BY_ID.flame,
    FRUIT_BY_ID.ice,
    FRUIT_BY_ID.light,
    FRUIT_BY_ID.magma,
    FRUIT_BY_ID.buddha,
    FRUIT_BY_ID.dough,
    FRUIT_BY_ID.kitsune,
    FRUIT_BY_ID['east-dragon'],
    FRUIT_BY_ID.cerberus,
    FRUIT_BY_ID['leviathan-fruit'],
    FRUIT_BY_ID['celestial-fox'],
    FRUIT_BY_ID.hydra,
    FRUIT_BY_ID.kraken,
    FRUIT_BY_ID.solar,
    FRUIT_BY_ID.void,
    FRUIT_BY_ID.chrono,
  ].filter(Boolean);
}

export function rollFruitCostForLevel(level: number): number {
  return Math.max(250, Math.min(25000, Math.round(250 + (level - 1) * 35)));
}

export const RACE_ROLL_COST = 1200;
export const AURA_UNLOCK_COST = 2500;
export const INSTINCT_UNLOCK_COST = 4500;

export function rollRandomFruit(): BloxFruitDef {
  const totalWeight = BLOX_FRUITS.reduce((sum, f) => sum + f.weight, 0);
  let r = Math.random() * totalWeight;
  for (const f of BLOX_FRUITS) {
    r -= f.weight;
    if (r <= 0) return f;
  }
  return BLOX_FRUITS[BLOX_FRUITS.length - 1];
}

export function rollRandomRace(current: RaceId): RaceDef {
  const pool = RACES.filter((r) => r.id !== current);
  const totalWeight = pool.reduce((sum, r) => sum + r.weight, 0);
  let r = Math.random() * totalWeight;
  for (const race of pool) {
    r -= race.weight;
    if (r <= 0) return race;
  }
  return pool[0];
}

export function xpNeededForLevel(level: number): number {
  return Math.round(100 + Math.pow(level, 1.38) * 32);
}

export function createDefaultBloxSave(): BloxFruitsSave {
  return {
    level: 1,
    xp: 0,
    beli: 3500,
    fragments: 200,
    bounty: 2500,
    statPoints: 6,
    stats: { melee: 1, defense: 1, sword: 1, fruit: 1 },
    equippedFruit: 'kitsune', // Start with iconic Kitsune so players immediately experience the authentic look & power!
    storedFruits: ['east-dragon', 'buddha', 'flame', 'dough'],
    fruitMastery: { kitsune: 1, 'east-dragon': 1, buddha: 1, flame: 1 },
    race: 'human',
    ownedBoats: ['dinghy'],
    activeBoat: 'dinghy',
    ownedSwords: ['cutlass'],
    equippedSword: 'cutlass',
    ownedStyles: ['combat'],
    equippedStyle: 'combat',
    ownedAccessories: [],
    equippedAccessory: null,
    auraUnlocked: true,
    auraLevel: 1,
    instinctUnlocked: true,
    redeemedCodes: [],
    spawnIsland: 'starter',
    activeQuest: null,
    totalRolls: 0,
    totalDefeated: 0,
    chestsOpened: 0,
    seaBeastsSlain: 0,
    awakenedNodes: {},
    currentSea: 1,
  };
}

export function loadBloxSave(): BloxFruitsSave {
  try {
    const raw = localStorage.getItem(BLOX_SAVE_KEY);
    if (!raw) return createDefaultBloxSave();
    const parsed = JSON.parse(raw) as Partial<BloxFruitsSave>;
    const def = createDefaultBloxSave();
    return {
      ...def,
      ...parsed,
      stats: { ...def.stats, ...(parsed.stats ?? {}) },
      fruitMastery: { ...def.fruitMastery, ...(parsed.fruitMastery ?? {}) },
      storedFruits: Array.isArray(parsed.storedFruits)
        ? parsed.storedFruits.filter((id) => Boolean(FRUIT_BY_ID[id]))
        : def.storedFruits,
      ownedBoats: Array.isArray(parsed.ownedBoats) && parsed.ownedBoats.length > 0
        ? parsed.ownedBoats.filter((id) => Boolean(BOAT_BY_ID[id]))
        : ['dinghy'],
      ownedSwords: Array.isArray(parsed.ownedSwords) && parsed.ownedSwords.length > 0
        ? parsed.ownedSwords.filter((id) => Boolean(SWORD_BY_ID[id]))
        : ['cutlass'],
      ownedStyles: Array.isArray(parsed.ownedStyles) && parsed.ownedStyles.length > 0
        ? parsed.ownedStyles.filter((id) => Boolean(STYLE_BY_ID[id]))
        : ['combat'],
      ownedAccessories: Array.isArray(parsed.ownedAccessories)
        ? parsed.ownedAccessories.filter((id) => Boolean(ACCESSORY_BY_ID[id]))
        : [],
      redeemedCodes: Array.isArray(parsed.redeemedCodes) ? parsed.redeemedCodes : [],
      equippedFruit: parsed.equippedFruit && FRUIT_BY_ID[parsed.equippedFruit] ? parsed.equippedFruit : null,
      equippedSword: parsed.equippedSword && SWORD_BY_ID[parsed.equippedSword] ? parsed.equippedSword : 'cutlass',
      equippedStyle: parsed.equippedStyle && STYLE_BY_ID[parsed.equippedStyle] ? parsed.equippedStyle : 'combat',
      equippedAccessory: parsed.equippedAccessory && ACCESSORY_BY_ID[parsed.equippedAccessory] ? parsed.equippedAccessory : null,
      race: parsed.race && RACE_BY_ID[parsed.race] ? parsed.race : 'human',
      spawnIsland: parsed.spawnIsland && ISLAND_BY_ID[parsed.spawnIsland] ? parsed.spawnIsland : 'starter',
      awakenedNodes:
        parsed.awakenedNodes && typeof parsed.awakenedNodes === 'object' && !Array.isArray(parsed.awakenedNodes)
          ? (parsed.awakenedNodes as Record<string, string[]>)
          : {},
      currentSea: parsed.currentSea === 2 || parsed.currentSea === 3 ? parsed.currentSea : 1,
    };
  } catch {
    return createDefaultBloxSave();
  }
}

export function saveBloxSave(save: BloxFruitsSave): void {
  try {
    localStorage.setItem(BLOX_SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore quota issues
  }
}
