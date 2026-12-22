// Complete data catalog for the 3D Blox Fruits mode
// Fruits, colors, and motifs are modeled directly after the attached Blox Fruits tier list.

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
  damage: number; // base damage before Fruit stat multiplier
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
  type: 'Natural' | 'Elemental' | 'Beast';
  color: string;
  accent: string;
  glow: string;
  stemColor: string;
  motif: FruitMotif;
  value: number;
  weight: number; // gacha roll weight
  elementalDodge?: boolean;
  skills: [BloxFruitSkill, BloxFruitSkill, BloxFruitSkill, BloxFruitSkill];
}

export type RaceId = 'human' | 'shark' | 'angel' | 'rabbit' | 'cyborg' | 'ghoul';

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
  defenseMult: number; // damage taken multiplier (lower = tankier)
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
  x: number;
  z: number;
  y: number; // surface height above sea level (0)
  radius: number;
  levelRange: string;
  recommendedLevel: number;
  groundColor: string;
  beachColor: string;
  cliffColor: string;
  accentColor: string;
  dockAngle: number; // radians pointing toward open water
  hasFruitDealer?: boolean;
  hasBoatDealer?: boolean;
  hasRaceDealer?: boolean;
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
  progress: number;
  goal: number;
  rewardXp: number;
  rewardBeli: number;
}

export interface BloxFruitsSave {
  level: number;
  xp: number;
  beli: number;
  statPoints: number;
  stats: BloxFruitsStats;
  equippedFruit: string | null;
  storedFruits: string[];
  race: RaceId;
  ownedBoats: string[];
  activeBoat: string;
  spawnIsland: string;
  activeQuest: ActiveQuestState | null;
  totalRolls: number;
  totalDefeated: number;
  chestsOpened: number;
}

export const BLOX_SAVE_KEY = 'blox_fruits_save_v1';

export const RARITY_COLORS: Record<FruitRarity, { text: string; bg: string; border: string; glow: string }> = {
  Common: { text: '#cbd5e1', bg: '#1e293b', border: '#64748b', glow: '#94a3b8' },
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

// All ~40 Blox Fruits matching the attached 5-row tier list image
export const BLOX_FRUITS: BloxFruitDef[] = [
  // ── ROW 1 (Mythical Icons) ──────────────────────────────────────────────
  {
    id: 'east-dragon', name: 'East Dragon', rarity: 'Mythical', tierRow: 1, type: 'Beast',
    color: '#16a34a', accent: '#facc15', glow: '#4ade80', stemColor: '#fbbf24', motif: 'dragon',
    value: 15000000, weight: 1.2,
    skills: makeSkills('#22c55e', '#facc15',
      ['Heatwave Cannon', 'beam', 46, 18, 3.5, 42, 4.5, 'Golden dragon breath beam'],
      ['Draconic Rush', 'dash-strike', 42, 22, 4.5, 22, 5.5, 'Coil dash burning nearby foes'],
      ['Scorched Skies', 'meteor-rain', 68, 34, 8, 36, 9, 'Blazing dragon fireballs rain down'],
      ['Dragon Sovereign', 'transform', 58, 45, 13, 28, 12, 'Awaken emerald-gold dragon aura']
    ),
  },
  {
    id: 'west-dragon', name: 'West Dragon', rarity: 'Mythical', tierRow: 1, type: 'Beast',
    color: '#059669', accent: '#f97316', glow: '#fb923c', stemColor: '#ef4444', motif: 'dragon',
    value: 15000000, weight: 1.2,
    skills: makeSkills('#10b981', '#f97316',
      ['Ember Beam', 'beam', 48, 18, 3.6, 44, 4.5, 'Twin-core solar flame lance'],
      ['Inferno Spiral', 'tornado', 44, 24, 5, 26, 7.5, 'Twisting vortex of golden flame'],
      ['Cataclysm Rain', 'meteor-rain', 72, 36, 8.5, 38, 10, 'Volcanic dragon meteors'],
      ['Imperial Flight', 'transform', 64, 45, 13, 30, 12, 'Full dragon armor surge']
    ),
  },
  {
    id: 'kitsune', name: 'Kitsune', rarity: 'Mythical', tierRow: 1, type: 'Beast',
    color: '#1d4ed8', accent: '#38bdf8', glow: '#60a5fa', stemColor: '#93c5fd', motif: 'kitsune',
    value: 8000000, weight: 1.8,
    skills: makeSkills('#2563eb', '#38bdf8',
      ['Accursed Enchant', 'projectile', 38, 14, 2.8, 40, 3.8, 'Twin azure foxfire orbs'],
      ['Tails of Burning', 'dash-strike', 44, 20, 4.2, 24, 5.5, 'Blazing phantom lunge'],
      ['Fox Fire Disruption', 'nova', 56, 28, 6.5, 20, 11, 'Nine-tail blue spirit explosion'],
      ['Azure Kitsune', 'transform', 60, 42, 12, 26, 12, 'Unleash mystical nine-tail speed']
    ),
  },
  {
    id: 'crimson-kitsune', name: 'Crimson Kitsune', rarity: 'Mythical', tierRow: 1, type: 'Beast',
    color: '#f8fafc', accent: '#ef4444', glow: '#fb923c', stemColor: '#dc2626', motif: 'kitsune',
    value: 8500000, weight: 1.5,
    skills: makeSkills('#ef4444', '#fde047',
      ['Shrine Fireball', 'projectile', 42, 15, 2.8, 42, 4, 'White-crimson spirit blaze'],
      ['Torii Dash', 'teleport-strike', 46, 22, 4.5, 28, 6, 'Blink slash through target'],
      ['Nine-Tail Nova', 'nova', 60, 30, 7, 22, 12, 'Radiant scarlet shrine blast'],
      ['Sacred Fox Form', 'transform', 64, 42, 12, 28, 12, 'Ascend into crimson guardian aura']
    ),
  },
  {
    id: 'leopard', name: 'Leopard', rarity: 'Mythical', tierRow: 1, type: 'Beast',
    color: '#f97316', accent: '#fde047', glow: '#fb923c', stemColor: '#f43f5e', motif: 'beast',
    value: 5000000, weight: 2.2,
    skills: makeSkills('#f97316', '#fde047',
      ['Finger Revolver', 'projectile', 36, 14, 2.6, 36, 3.2, 'Rapid claw shockwave'],
      ['Spiraling Kick', 'dash-strike', 42, 18, 4, 24, 5, 'Blazing high-speed blitz'],
      ['Afterimage Assault', 'teleport-strike', 52, 28, 6.2, 26, 7.5, 'Blink claw combo burst'],
      ['Apex Beast', 'transform', 58, 40, 12, 24, 10, 'Explosive predator transformation']
    ),
  },
  {
    id: 'wolf', name: 'Werewolf', rarity: 'Mythical', tierRow: 1, type: 'Beast',
    color: '#64748b', accent: '#c084fc', glow: '#a855f7', stemColor: '#9333ea', motif: 'beast',
    value: 4500000, weight: 2.4,
    skills: makeSkills('#7c3aed', '#e2e8f0',
      ['Moonlit Claw', 'projectile', 36, 14, 2.8, 34, 3.8, 'Violet crescent rend'],
      ['Shadow Pounce', 'dash-strike', 44, 20, 4.2, 24, 5.5, 'Ferocious leaping strike'],
      ['Lunar Howl', 'nova', 52, 28, 6.8, 22, 12, 'Sonic shockwave howl'],
      ['Eclipse Fenrir', 'transform', 58, 42, 12, 26, 11, 'Phantom wolf overdrive']
    ),
  },
  {
    id: 'buddha', name: 'Buddha', rarity: 'Legendary', tierRow: 1, type: 'Beast',
    color: '#facc15', accent: '#f97316', glow: '#fde047', stemColor: '#fef08a', motif: 'buddha',
    value: 1200000, weight: 5,
    skills: makeSkills('#facc15', '#fb923c',
      ['Impact', 'nova', 32, 14, 3.5, 18, 10, 'Golden shockwave ring'],
      ['Heavenly Impact', 'sky-drop', 42, 22, 5.5, 28, 9, 'Giant palm crashes from above'],
      ['Light of Annihilation', 'beam', 48, 28, 7, 38, 6, 'Blinding golden judgment ray'],
      ['Buddha Transform', 'transform', 54, 36, 12, 22, 13, 'Grow into a colossal golden titan!']
    ),
  },
  {
    id: 'control', name: 'Control', rarity: 'Mythical', tierRow: 1, type: 'Natural',
    color: '#3b82f6', accent: '#93c5fd', glow: '#60a5fa', stemColor: '#e0f2fe', motif: 'cloud',
    value: 3200000, weight: 2.5,
    skills: makeSkills('#3b82f6', '#bae6fd',
      ['Control Area', 'freeze-dome', 28, 16, 4.5, 26, 13, 'Expanding spatial ROOM dome'],
      ['Levitate Slam', 'sky-drop', 44, 22, 5, 32, 8, 'Drop shattered boulders'],
      ['Echo Knife', 'teleport-strike', 48, 26, 6, 28, 6.5, 'Blink spatial cut'],
      ['Gamma Rush', 'beam', 62, 38, 10, 38, 6, 'High-voltage surgical blitz']
    ),
  },
  {
    id: 'gas', name: 'Gas', rarity: 'Mythical', tierRow: 1, type: 'Elemental',
    color: '#4c1d95', accent: '#38bdf8', glow: '#c084fc', stemColor: '#7dd3fc', motif: 'skull',
    value: 3200000, weight: 2.6, elementalDodge: true,
    skills: makeSkills('#7e22ce', '#38bdf8',
      ['Suffocating Fumes', 'projectile', 34, 14, 2.8, 36, 4.5, 'Toxic blue-violet blast'],
      ['Raging Vapor', 'tornado', 44, 22, 5.2, 28, 8.5, 'Swirling spectral gas vortex'],
      ['Ignition Burst', 'nova', 52, 28, 6.8, 20, 11.5, 'Ignited plasma detonation'],
      ['Gas Knight', 'transform', 60, 40, 12, 26, 11, 'Erupt with ethereal flame armor']
    ),
  },
  {
    id: 'dough', name: 'Dough', rarity: 'Mythical', tierRow: 1, type: 'Elemental',
    color: '#f5f3ff', accent: '#c084fc', glow: '#e9d5ff', stemColor: '#f472b6', motif: 'dough',
    value: 2800000, weight: 2.8, elementalDodge: true,
    skills: makeSkills('#e9d5ff', '#ec4899',
      ['Missile Jab', 'dash-strike', 38, 16, 3.2, 28, 5, 'High-impact dough punch'],
      ['Pastry River', 'beam', 42, 20, 4.8, 36, 5.5, 'Sweeping sticky barrage'],
      ['Piercing Clothesline', 'tornado', 48, 28, 6.5, 24, 8, 'Spinning spiked dough wheel'],
      ['Dough Fist Barrage', 'meteor-rain', 64, 40, 11, 34, 10, 'Raining awakened giant fists']
    ),
  },
  {
    id: 'portal', name: 'Portal', rarity: 'Legendary', tierRow: 1, type: 'Natural',
    color: '#0284c7', accent: '#67e8f9', glow: '#38bdf8', stemColor: '#cffafe', motif: 'portal',
    value: 1900000, weight: 4.5,
    skills: makeSkills('#0ea5e9', '#67e8f9',
      ['Portal Dash', 'teleport-strike', 34, 14, 3, 30, 5.5, 'Warp straight onto target'],
      ['Parallel Escape', 'dash-strike', 26, 16, 4.5, 28, 4.5, 'Phase slip with shockwave'],
      ['Dimensional Rift', 'freeze-dome', 44, 26, 7, 26, 12, 'Trap foes in mirror rift'],
      ['World Warp', 'nova', 56, 36, 11, 24, 13, 'Collapse portal energy around you']
    ),
  },

  // ── ROW 2 (Top Elementals & Mythicals) ─────────────────────────────────
  {
    id: 'yeti', name: 'Yeti', rarity: 'Mythical', tierRow: 2, type: 'Beast',
    color: '#bae6fd', accent: '#38bdf8', glow: '#e0f2fe', stemColor: '#92400e', motif: 'beast',
    value: 5000000, weight: 2.0,
    skills: makeSkills('#7dd3fc', '#f8fafc',
      ['Glacier Punch', 'projectile', 40, 15, 3, 36, 4.2, 'Hurl jagged frost boulder'],
      ['Arctic Slam', 'sky-drop', 48, 22, 5, 26, 9, 'Leap and shatter ice beneath'],
      ['Blizzard Roar', 'freeze-dome', 52, 28, 7, 24, 12, 'Freeze everyone in howling gale'],
      ['Yeti Rampage', 'transform', 62, 42, 12, 28, 12, 'Unleash frost titan fury']
    ),
  },
  {
    id: 'light', name: 'Light', rarity: 'Rare', tierRow: 2, type: 'Elemental',
    color: '#facc15', accent: '#fef08a', glow: '#fde047', stemColor: '#65a30d', motif: 'star',
    value: 650000, weight: 10, elementalDodge: true,
    skills: makeSkills('#fde047', '#ffffff',
      ['Light Ray', 'beam', 32, 12, 2.5, 48, 3.8, 'Piercing laser beam'],
      ['Barrage of Light', 'meteor-rain', 42, 20, 5, 34, 8.5, 'Rain radiant photon beams'],
      ['Reflection Kick', 'teleport-strike', 40, 22, 5.2, 32, 5.5, 'Warp at lightspeed and kick'],
      ['Sky Beam Judgment', 'sky-drop', 52, 32, 8.5, 36, 10, 'Giant golden pillar from heaven']
    ),
  },
  {
    id: 'magma', name: 'Magma', rarity: 'Rare', tierRow: 2, type: 'Elemental',
    color: '#1c1917', accent: '#f97316', glow: '#ef4444', stemColor: '#dc2626', motif: 'lava',
    value: 960000, weight: 8, elementalDodge: true,
    skills: makeSkills('#f97316', '#facc15',
      ['Magma Clap', 'projectile', 38, 14, 2.8, 34, 4.5, 'Molten volcanic boulder'],
      ['Magma Eruption', 'nova', 46, 20, 4.8, 18, 10, 'Lava bursts beneath your feet'],
      ['Magma Hound', 'dash-strike', 50, 26, 6, 28, 6, 'Charging lava wolf jaws'],
      ['Volcanic Storm', 'meteor-rain', 66, 36, 9.5, 38, 11, 'Hellish rain of magma fists']
    ),
  },
  {
    id: 'pain', name: 'Pain', rarity: 'Legendary', tierRow: 2, type: 'Natural',
    color: '#fda4af', accent: '#ffffff', glow: '#fb7185', stemColor: '#9f1239', motif: 'paw',
    value: 2300000, weight: 4,
    skills: makeSkills('#fb7185', '#ffffff',
      ['Heavy Pain', 'projectile', 34, 14, 2.8, 42, 3.8, 'Air-pressure paw cannon'],
      ['Pain Barrage', 'beam', 40, 20, 4.6, 38, 4.5, 'Shockwave volley burst'],
      ['Self Repel', 'teleport-strike', 44, 24, 5.5, 30, 6, 'Launch yourself like a comet'],
      ['Torture Bomb', 'nova', 64, 38, 10.5, 28, 14, 'Massive crimson paw dome blast']
    ),
  },
  {
    id: 'rumble', name: 'Rumble', rarity: 'Legendary', tierRow: 2, type: 'Elemental',
    color: '#1e3a8a', accent: '#38bdf8', glow: '#0ea5e9', stemColor: '#7dd3fc', motif: 'lightning',
    value: 2100000, weight: 4.5, elementalDodge: true,
    skills: makeSkills('#38bdf8', '#e0f2fe',
      ['Lightning Bolt', 'beam', 38, 14, 2.8, 44, 4, 'Instant azure thunder lance'],
      ['Sky Judgment', 'sky-drop', 48, 22, 5.2, 34, 9.5, 'Colossal thunderbolt strike'],
      ['Electric Flash', 'teleport-strike', 42, 20, 4.5, 28, 5.5, 'Zap dash shock stun'],
      ['Thunderball Destruction', 'nova', 66, 40, 11, 28, 14, 'Giant descending storm sphere']
    ),
  },
  {
    id: 'spirit', name: 'Spirit', rarity: 'Mythical', tierRow: 2, type: 'Natural',
    color: '#38bdf8', accent: '#f43f5e', glow: '#c084fc', stemColor: '#fde047', motif: 'split',
    value: 3400000, weight: 2.4,
    skills: makeSkills('#38bdf8', '#f43f5e',
      ['Frost Soul', 'projectile', 36, 14, 2.8, 38, 4, 'Dual-tone soul flare'],
      ['Wrath of Ra', 'beam', 46, 22, 5, 40, 5, 'Twin sun & storm surge'],
      ['Spirits Barrage', 'meteor-rain', 54, 30, 7.2, 34, 9.5, 'Swarming fire & ice souls'],
      ['End Times', 'nova', 64, 40, 11, 24, 13, 'Duality storm detonation']
    ),
  },

  // ── ROW 3 (Beasts & High-Tier Paramecia) ─────────────────────────────────
  {
    id: 't-rex', name: 'T-Rex', rarity: 'Mythical', tierRow: 3, type: 'Beast',
    color: '#e7e5e4', accent: '#78350f', glow: '#f59e0b', stemColor: '#14532d', motif: 'skull',
    value: 2700000, weight: 2.8,
    skills: makeSkills('#f59e0b', '#fef3c7',
      ['Tail Swipe', 'dash-strike', 38, 14, 2.8, 22, 5.5, 'Prehistoric tail cleave'],
      ['Predatory Screech', 'nova', 44, 20, 4.8, 20, 10, 'Fear-inducing roar shockwave'],
      ['Hunter Leap', 'sky-drop', 50, 26, 6.2, 28, 9, 'Brutal apex stomp from above'],
      ['Reptilian Overlord', 'transform', 58, 40, 12, 26, 11, 'Ancient tyrant predator aura']
    ),
  },
  {
    id: 'ice', name: 'Ice', rarity: 'Uncommon', tierRow: 3, type: 'Elemental',
    color: '#38bdf8', accent: '#e0f2fe', glow: '#7dd3fc', stemColor: '#1e293b', motif: 'crystal',
    value: 350000, weight: 16, elementalDodge: true,
    skills: makeSkills('#38bdf8', '#e0f2fe',
      ['Ice Spears', 'projectile', 26, 10, 2.4, 38, 3.2, 'Razor icicle lance'],
      ['Ice Surge', 'beam', 32, 16, 4.2, 34, 4.8, 'Freezing glacier wave'],
      ['Glacial Epoch', 'freeze-dome', 38, 24, 6.5, 22, 11, 'Freeze all nearby foes solid'],
      ['Absolute Zero', 'sky-drop', 48, 32, 9.5, 30, 10, 'Giant falling ice berg']
    ),
  },
  {
    id: 'mammoth', name: 'Mammoth', rarity: 'Mythical', tierRow: 3, type: 'Beast',
    color: '#581c87', accent: '#fbbf24', glow: '#a855f7', stemColor: '#a3e635', motif: 'beast',
    value: 2700000, weight: 2.8,
    skills: makeSkills('#9333ea', '#fde047',
      ['Ancient Tusks', 'dash-strike', 38, 16, 3.2, 24, 5.5, 'Crushing ivory charge'],
      ['Stampede', 'tornado', 44, 24, 5.5, 26, 8, 'Rumbling earthquake rush'],
      ['Permafrost Quake', 'nova', 50, 28, 7, 22, 12, 'Massive shockwave stomp'],
      ['Mammoth Form', 'transform', 58, 42, 12, 26, 12, 'Heavy armored titan mode']
    ),
  },
  {
    id: 'gravity', name: 'Gravity', rarity: 'Mythical', tierRow: 3, type: 'Natural',
    color: '#6d28d9', accent: '#c084fc', glow: '#a855f7', stemColor: '#e9d5ff', motif: 'crystal',
    value: 2500000, weight: 3,
    skills: makeSkills('#8b5cf6', '#e9d5ff',
      ['Gravity Push', 'nova', 34, 14, 3, 20, 10, 'Violet force repulsion wave'],
      ['Gravity Obeisance', 'freeze-dome', 42, 22, 5.2, 26, 12, 'Pin targets to the earth'],
      ['Meteor Pitch', 'sky-drop', 52, 28, 6.8, 34, 10, 'Tear a glowing boulder from orbit'],
      ['Meteor Shower', 'meteor-rain', 64, 38, 10.5, 38, 12, 'Apocalyptic cosmic barrage']
    ),
  },
  {
    id: 'blizzard', name: 'Blizzard', rarity: 'Legendary', tierRow: 3, type: 'Elemental',
    color: '#e0f2fe', accent: '#38bdf8', glow: '#bae6fd', stemColor: '#ffffff', motif: 'cloud',
    value: 2400000, weight: 3.8, elementalDodge: true,
    skills: makeSkills('#bae6fd', '#38bdf8',
      ['Snowflake Shuriken', 'projectile', 32, 14, 2.8, 38, 3.8, 'Spinning frost blade'],
      ['White Out', 'freeze-dome', 40, 22, 5.2, 24, 12, 'Blinding icy domain'],
      ['Howling Gales', 'tornado', 46, 26, 6.5, 26, 9, 'Tornado of biting snow'],
      ['Blizzard Domain', 'meteor-rain', 58, 36, 10, 34, 12, 'Raging glacial hailstorm']
    ),
  },
  {
    id: 'venom', name: 'Venom', rarity: 'Mythical', tierRow: 3, type: 'Natural',
    color: '#7f1d1d', accent: '#9333ea', glow: '#c026d3', stemColor: '#f59e0b', motif: 'skull',
    value: 3000000, weight: 2.6,
    skills: makeSkills('#a21caf', '#ef4444',
      ['Poison Daggers', 'projectile', 36, 14, 2.8, 38, 3.8, 'Corrosive purple venom fangs'],
      ['Noxious Shot', 'beam', 42, 20, 4.8, 36, 5, 'Toxic sludge stream'],
      ['Venomous Fog', 'nova', 50, 28, 6.8, 22, 12, 'Melting poison pool eruption'],
      ['Hydra Transform', 'transform', 62, 42, 12, 28, 12, 'Awaken three-headed venom aura']
    ),
  },
  {
    id: 'shadow', name: 'Shadow', rarity: 'Mythical', tierRow: 3, type: 'Natural',
    color: '#4c1d95', accent: '#e879f9', glow: '#a855f7', stemColor: '#f43f5e', motif: 'wing',
    value: 2900000, weight: 2.7,
    skills: makeSkills('#9333ea', '#e879f9',
      ['Somber Rebellion', 'projectile', 34, 14, 2.8, 38, 3.6, 'Swarming dark bats'],
      ['Shade Step', 'teleport-strike', 42, 20, 4.5, 28, 6, 'Shadow blink ambush'],
      ['Umbrage', 'tornado', 48, 28, 6.8, 24, 9, 'Rising bat vortex'],
      ['Corvus Torment', 'nova', 60, 38, 11, 26, 13, 'Massive nocturnal explosion']
    ),
  },
  {
    id: 'diamond', name: 'Diamond', rarity: 'Uncommon', tierRow: 3, type: 'Natural',
    color: '#0284c7', accent: '#bae6fd', glow: '#38bdf8', stemColor: '#7dd3fc', motif: 'crystal',
    value: 600000, weight: 14,
    skills: makeSkills('#0ea5e9', '#e0f2fe',
      ['Encrust', 'transform', 24, 14, 6, 14, 6, 'Diamond armor shell'],
      ['Beaming Tackle', 'dash-strike', 32, 16, 3.6, 22, 5, 'Shining armored lunge'],
      ['Diamond Hail', 'meteor-rain', 42, 24, 6.2, 32, 9, 'Shower razor gem shards'],
      ['Crystal Flash', 'nova', 46, 30, 8.5, 22, 11, 'Blinding jewel blast']
    ),
  },
  {
    id: 'sound', name: 'Sound', rarity: 'Legendary', tierRow: 3, type: 'Natural',
    color: '#7e22ce', accent: '#f472b6', glow: '#e879f9', stemColor: '#ec4899', motif: 'speaker',
    value: 1700000, weight: 5,
    skills: makeSkills('#d946ef', '#38bdf8',
      ['Rhapsody Notes', 'projectile', 32, 12, 2.5, 38, 3.8, 'Musical energy chords'],
      ['Fortissimo', 'beam', 40, 20, 4.8, 38, 5.2, 'Sonic bassline laser'],
      ['Tempo Drop', 'nova', 48, 26, 6.5, 22, 12, 'Party shockwave beat drop'],
      ['Glorious Harmony', 'meteor-rain', 58, 36, 10, 34, 11, 'Sympathetic disco beam rain']
    ),
  },
  {
    id: 'phoenix', name: 'Phoenix', rarity: 'Legendary', tierRow: 3, type: 'Beast',
    color: '#2563eb', accent: '#fbbf24', glow: '#38bdf8', stemColor: '#f97316', motif: 'wing',
    value: 1800000, weight: 4.6,
    skills: makeSkills('#38bdf8', '#fde047',
      ['Cannon', 'projectile', 30, 12, 2.8, 38, 4, 'Blue healing fire orb'],
      ['Swift Flight', 'dash-strike', 36, 18, 4.2, 26, 5.5, 'Winged azure flame dive'],
      ['Regeneration Flames', 'nova', 30, 26, 8, 18, 10, 'Healing flame burst'],
      ['Phoenix Form', 'transform', 54, 38, 12, 26, 12, 'Ascend with blazing blue wings']
    ),
  },

  // ── ROW 4 (Mid / Fan Favorites) ─────────────────────────────────────────
  {
    id: 'creation', name: 'Creation', rarity: 'Legendary', tierRow: 4, type: 'Natural',
    color: '#2563eb', accent: '#ef4444', glow: '#facc15', stemColor: '#22c55e', motif: 'rubik',
    value: 1400000, weight: 5.5,
    skills: makeSkills('#3b82f6', '#facc15',
      ['Block Wall', 'nova', 30, 14, 3.2, 18, 9, 'Pop vibrant prism barrier'],
      ['Cube Crash', 'sky-drop', 42, 22, 5.2, 30, 8.5, 'Drop giant puzzle cubes'],
      ['Prism Rush', 'dash-strike', 38, 20, 4.8, 24, 5.5, 'Ricochet cube dash'],
      ['Grand Construct', 'meteor-rain', 54, 34, 9.5, 34, 10, 'Storm of neon cube blocks']
    ),
  },
  {
    id: 'eagle', name: 'Eagle', rarity: 'Uncommon', tierRow: 4, type: 'Beast',
    color: '#f8fafc', accent: '#b91c1c', glow: '#fca5a5', stemColor: '#78350f', motif: 'wing',
    value: 550000, weight: 15,
    skills: makeSkills('#f1f5f9', '#ef4444',
      ['Feather Slice', 'projectile', 24, 10, 2.4, 38, 3.2, 'Razor wing feathers'],
      ['Soaring Talon', 'dash-strike', 30, 16, 3.8, 24, 5, 'High-speed talon dive'],
      ['Gale Flap', 'tornado', 36, 22, 5.5, 22, 8, 'Fierce gust cyclone'],
      ['Sky Sovereign', 'transform', 42, 32, 10, 24, 10, 'Spread mighty white wings']
    ),
  },
  {
    id: 'dark', name: 'Dark', rarity: 'Uncommon', tierRow: 4, type: 'Elemental',
    color: '#3b0764', accent: '#d946ef', glow: '#a855f7', stemColor: '#581c87', motif: 'portal',
    value: 500000, weight: 15, elementalDodge: true,
    skills: makeSkills('#581c87', '#e879f9',
      ['Dark Rocks', 'projectile', 26, 12, 2.6, 36, 4, 'Abyssal gravitational stones'],
      ['Black Spiral', 'tornado', 34, 18, 4.6, 24, 8.5, 'Pulling black hole vortex'],
      ['Black Hole', 'freeze-dome', 38, 24, 6.5, 24, 11.5, 'Bind targets in darkness'],
      ['Endless Hole', 'nova', 48, 32, 9.5, 24, 12, 'Void pulse detonation']
    ),
  },
  {
    id: 'blade-purple', name: 'Gravity Blade', rarity: 'Rare', tierRow: 4, type: 'Natural',
    color: '#7c3aed', accent: '#c4b5fd', glow: '#a78bfa', stemColor: '#22c55e', motif: 'blade',
    value: 750000, weight: 11,
    skills: makeSkills('#8b5cf6', '#ede9fe',
      ['Violet Slash', 'projectile', 28, 10, 2.2, 38, 3.5, 'Crescent energy slice'],
      ['Phantom Cut', 'teleport-strike', 36, 18, 4.2, 26, 5.5, 'Blink bisect attack'],
      ['Blade Storm', 'tornado', 40, 24, 6, 24, 8, 'Spinning cyclone of blades'],
      ['Severance', 'beam', 50, 32, 8.5, 40, 5.5, 'Wide violet spatial cut']
    ),
  },
  {
    id: 'flame', name: 'Flame', rarity: 'Uncommon', tierRow: 4, type: 'Elemental',
    color: '#f97316', accent: '#fde047', glow: '#fb923c', stemColor: '#22c55e', motif: 'flame',
    value: 250000, weight: 18, elementalDodge: true,
    skills: makeSkills('#f97316', '#fde047',
      ['Fire Bullets', 'projectile', 24, 10, 2.2, 38, 3.5, 'Rapid blazing fireballs'],
      ['Burning Blast', 'beam', 30, 16, 3.8, 34, 4.5, 'Seering flame column'],
      ['Fire Pillar', 'tornado', 36, 22, 5.6, 24, 8.5, 'Towering fiery cyclone'],
      ['Flame Destroyer', 'sky-drop', 50, 32, 9, 34, 11, 'Colossal miniature sun']
    ),
  },
  {
    id: 'love', name: 'Love', rarity: 'Legendary', tierRow: 4, type: 'Natural',
    color: '#ec4899', accent: '#fda4af', glow: '#f472b6', stemColor: '#fbcfe8', motif: 'heart',
    value: 1300000, weight: 6,
    skills: makeSkills('#ec4899', '#fbcfe8',
      ['Heart Shot', 'projectile', 30, 12, 2.5, 40, 3.8, 'Piercing love arrow'],
      ['Cupid Rush', 'dash-strike', 36, 18, 4, 24, 5.5, 'Dazzling pink heart dash'],
      ['Irresistible Attraction', 'nova', 44, 24, 6.2, 20, 11, 'Charm shockwave burst'],
      ['Besto Friendo', 'meteor-rain', 54, 34, 9.5, 34, 10, 'Shower glowing heart bombs']
    ),
  },
  {
    id: 'spider', name: 'Spider', rarity: 'Legendary', tierRow: 4, type: 'Natural',
    color: '#f8fafc', accent: '#64748b', glow: '#e2e8f0', stemColor: '#fb7185', motif: 'web',
    value: 1500000, weight: 5.5,
    skills: makeSkills('#f8fafc', '#cbd5e1',
      ['Thermal Laceration', 'beam', 32, 12, 2.5, 42, 3.5, 'Razor silk thread whip'],
      ['Multi-String Attack', 'projectile', 36, 18, 4, 40, 4.2, 'Web barrage lance'],
      ['Silk Prison', 'freeze-dome', 40, 24, 6.2, 24, 11, 'Tangle foes in silk dome'],
      ['Heavenly Punishment', 'meteor-rain', 56, 36, 9.5, 36, 10.5, 'Storm of razor silk pillars']
    ),
  },
  {
    id: 'quake', name: 'Quake', rarity: 'Legendary', tierRow: 4, type: 'Natural',
    color: '#1d4ed8', accent: '#bae6fd', glow: '#60a5fa', stemColor: '#93c5fd', motif: 'crystal',
    value: 1000000, weight: 6.8,
    skills: makeSkills('#3b82f6', '#ffffff',
      ['Quake Punch', 'projectile', 34, 14, 2.8, 34, 5, 'Cracked-air shock punch'],
      ['Fatal Demolisher', 'nova', 44, 22, 5.2, 22, 12, 'Shatter the air around you'],
      ['Air Crusher', 'beam', 48, 28, 6.8, 38, 6, 'Shattering seismic wave'],
      ['Sea Quake', 'meteor-rain', 62, 38, 11, 38, 13, 'Massive twin tsunami tremor']
    ),
  },
  {
    id: 'ghost', name: 'Ghost', rarity: 'Rare', tierRow: 4, type: 'Natural',
    color: '#f8fafc', accent: '#38bdf8', glow: '#cbd5e1', stemColor: '#64748b', motif: 'ghost',
    value: 940000, weight: 9,
    skills: makeSkills('#e2e8f0', '#38bdf8',
      ['Shivering Possession', 'projectile', 28, 12, 2.6, 36, 4, 'Chilling phantom bolt'],
      ['Spectral Slash', 'dash-strike', 34, 18, 4, 24, 5.5, 'Ethereal scythe cleave'],
      ['Cries of the Underworld', 'freeze-dome', 38, 24, 6.2, 22, 11, 'Eerie haunting stun ring'],
      ['Ghost Busters', 'nova', 50, 32, 9, 24, 12, 'Phantom clone explosion']
    ),
  },
  {
    id: 'rubber', name: 'Rubber', rarity: 'Rare', tierRow: 4, type: 'Natural',
    color: '#ec4899', accent: '#f472b6', glow: '#f9a8d4', stemColor: '#22c55e', motif: 'dough',
    value: 750000, weight: 10.5,
    skills: makeSkills('#f472b6', '#ffffff',
      ['Cannon', 'projectile', 26, 10, 2.2, 38, 3.8, 'Elastic Gum-Gum punch'],
      ['Smash', 'sky-drop', 34, 18, 4.2, 26, 8, 'Giant balloon fist slam'],
      ['Rush', 'dash-strike', 38, 22, 5.2, 26, 5.5, 'High-speed Gatling flurry'],
      ['Transformation (Gear 2)', 'transform', 46, 32, 10, 24, 10, 'Steaming pink speed overdrive!']
    ),
  },
  {
    id: 'bomb', name: 'Bomb', rarity: 'Common', tierRow: 4, type: 'Natural',
    color: '#451a03', accent: '#fb923c', glow: '#ef4444', stemColor: '#f59e0b', motif: 'bomb',
    value: 80000, weight: 22,
    skills: makeSkills('#ef4444', '#fde047',
      ['Targeted Bomb', 'projectile', 22, 10, 2.4, 34, 4.5, 'Lob a timed explosive'],
      ['Bomb Grab', 'dash-strike', 26, 14, 3.8, 18, 6, 'Close-range blast strike'],
      ['Land Mines', 'nova', 30, 18, 5, 16, 9.5, 'Cluster mine detonation'],
      ['Self Destruct', 'nova', 44, 28, 8.5, 22, 13, 'Huge crimson explosion']
    ),
  },

  // ── ROW 5 (Commons) ────────────────────────────────────────────────────
  {
    id: 'sand', name: 'Sand', rarity: 'Uncommon', tierRow: 5, type: 'Elemental',
    color: '#f59e0b', accent: '#fde68a', glow: '#fbbf24', stemColor: '#16a34a', motif: 'flame',
    value: 420000, weight: 16, elementalDodge: true,
    skills: makeSkills('#d97706', '#fef3c7',
      ['Desert Spada', 'beam', 26, 12, 2.6, 36, 4.2, 'Cutting desert sand blade'],
      ['Desert Funeral', 'freeze-dome', 32, 18, 4.8, 22, 9.5, 'Quicksand trap vortex'],
      ['Sand Tornado', 'tornado', 36, 22, 5.8, 24, 8.5, 'Searing dune cyclone'],
      ['Heavy Sand', 'sky-drop', 44, 30, 8.5, 30, 10, 'Collapsing canyon slam']
    ),
  },
  {
    id: 'smoke', name: 'Smoke', rarity: 'Common', tierRow: 5, type: 'Elemental',
    color: '#e2e8f0', accent: '#3b82f6', glow: '#93c5fd', stemColor: '#1e3a8a', motif: 'smoke',
    value: 100000, weight: 22, elementalDodge: true,
    skills: makeSkills('#cbd5e1', '#60a5fa',
      ['Smoke Slam', 'dash-strike', 22, 10, 2.5, 22, 5, 'Lunging vapor punch'],
      ['Smoke Blast', 'projectile', 24, 14, 3.2, 34, 4.5, 'Dense smoke cannon'],
      ['Smoke Liberation', 'tornado', 30, 20, 5.5, 22, 9, 'Rising choking storm'],
      ['Fog Burst', 'nova', 38, 28, 8.5, 22, 11, 'Sweeping cloud detonation']
    ),
  },
  {
    id: 'rocket', name: 'Rocket', rarity: 'Common', tierRow: 5, type: 'Natural',
    color: '#94a3b8', accent: '#e2e8f0', glow: '#cbd5e1', stemColor: '#22c55e', motif: 'bomb',
    value: 5000, weight: 28,
    skills: makeSkills('#94a3b8', '#f97316',
      ['Missile Fist', 'projectile', 18, 8, 2.2, 34, 3.8, 'Launch a whistling rocket'],
      ['Air Strike', 'sky-drop', 24, 14, 4, 28, 7.5, 'Target aerial missile drop'],
      ['Blast Off', 'dash-strike', 26, 16, 4.5, 22, 5.5, 'Thruster boost ram'],
      ['Rocket Rain', 'meteor-rain', 34, 26, 8, 30, 9.5, 'Barrage of iron rockets']
    ),
  },
  {
    id: 'chop', name: 'Blade (Chop)', rarity: 'Common', tierRow: 5, type: 'Natural',
    color: '#1d4ed8', accent: '#93c5fd', glow: '#60a5fa', stemColor: '#22c55e', motif: 'blade',
    value: 30000, weight: 26,
    skills: makeSkills('#2563eb', '#e2e8f0',
      ['Tackle', 'dash-strike', 20, 8, 2.2, 20, 4.5, 'Split-body lunge strike'],
      ['Dance', 'tornado', 26, 14, 4, 20, 7, 'Spinning blade whirlwind'],
      ['Party', 'nova', 30, 20, 5.5, 20, 9.5, 'Flying limbs barrage'],
      ['Sever Hurricane', 'meteor-rain', 38, 28, 8.5, 28, 9, 'Raining phantom blades']
    ),
  },
  {
    id: 'spike', name: 'Spike', rarity: 'Common', tierRow: 5, type: 'Natural',
    color: '#64748b', accent: '#a855f7', glow: '#cbd5e1', stemColor: '#16a34a', motif: 'blade',
    value: 180000, weight: 20,
    skills: makeSkills('#94a3b8', '#cbd5e1',
      ['Spike Summon', 'sky-drop', 22, 10, 2.4, 28, 6.5, 'Jagged ground spike erupt'],
      ['Whirlwind', 'tornado', 26, 14, 4, 22, 7.5, 'Needle spinning vortex'],
      ['Spiky Ball', 'dash-strike', 30, 18, 4.8, 24, 6, 'Rolling iron spike charge'],
      ['Spike Nova', 'nova', 38, 26, 8, 20, 11, 'Radial iron impale burst']
    ),
  },
  {
    id: 'spin', name: 'Spin', rarity: 'Common', tierRow: 5, type: 'Natural',
    color: '#cbd5e1', accent: '#64748b', glow: '#e2e8f0', stemColor: '#15803d', motif: 'spring',
    value: 7500, weight: 26,
    skills: makeSkills('#cbd5e1', '#38bdf8',
      ['Razor Wind', 'projectile', 18, 8, 2.2, 34, 3.5, 'Rotating air cutter'],
      ['Tornado Assault', 'tornado', 24, 14, 4.2, 22, 7.5, 'Spinning propeller gust'],
      ['Helicopter Leap', 'dash-strike', 26, 16, 4.5, 24, 5, 'Flying propeller dash'],
      ['Spring Cyclone', 'nova', 36, 26, 8, 22, 10, 'Huge centrifugal blast']
    ),
  },
];

export const FRUIT_BY_ID: Record<string, BloxFruitDef> = Object.fromEntries(
  BLOX_FRUITS.map((f) => [f.id, f])
);

export const RACES: RaceDef[] = [
  {
    id: 'human', name: 'Human', rarity: 'Common', weight: 32,
    color: '#94a3b8', accent: '#facc15',
    buffs: '+12% All Damage',
    speedMult: 1.0, jumpMult: 1.0, damageMult: 1.12, defenseMult: 1.0,
    swimImmune: false, lifesteal: 0, energyRegenMult: 1.0, maxAirJumps: 1,
  },
  {
    id: 'shark', name: 'Shark', rarity: 'Common', weight: 22,
    color: '#0284c7', accent: '#38bdf8',
    buffs: 'Swim Immune · -25% Damage Taken',
    speedMult: 1.02, jumpMult: 1.0, damageMult: 1.0, defenseMult: 0.75,
    swimImmune: true, lifesteal: 0, energyRegenMult: 1.05, maxAirJumps: 1,
  },
  {
    id: 'angel', name: 'Angel', rarity: 'Common', weight: 20,
    color: '#fef08a', accent: '#ffffff',
    buffs: 'Triple Air Jump · Higher Leap',
    speedMult: 1.05, jumpMult: 1.24, damageMult: 1.0, defenseMult: 0.94,
    swimImmune: false, lifesteal: 0, energyRegenMult: 1.15, maxAirJumps: 3,
  },
  {
    id: 'rabbit', name: 'Rabbit', rarity: 'Common', weight: 20,
    color: '#f8fafc', accent: '#f472b6',
    buffs: '+40% Move & Dash Speed',
    speedMult: 1.4, jumpMult: 1.12, damageMult: 1.0, defenseMult: 1.0,
    swimImmune: false, lifesteal: 0, energyRegenMult: 1.15, maxAirJumps: 2,
  },
  {
    id: 'cyborg', name: 'Cyborg', rarity: 'Rare', weight: 10,
    color: '#38bdf8', accent: '#e879f9',
    buffs: '+18% Defense · +45% Energy Regen',
    speedMult: 1.08, jumpMult: 1.05, damageMult: 1.08, defenseMult: 0.82,
    swimImmune: false, lifesteal: 0, energyRegenMult: 1.45, maxAirJumps: 2,
  },
  {
    id: 'ghoul', name: 'Ghoul', rarity: 'Legendary', weight: 8,
    color: '#ef4444', accent: '#a855f7',
    buffs: '14% Life Leech · +22% Speed',
    speedMult: 1.22, jumpMult: 1.08, damageMult: 1.1, defenseMult: 0.92,
    swimImmune: false, lifesteal: 0.14, energyRegenMult: 1.2, maxAirJumps: 2,
  },
];

export const RACE_BY_ID: Record<RaceId, RaceDef> = Object.fromEntries(
  RACES.map((r) => [r.id, r])
) as Record<RaceId, RaceDef>;

export const BOATS: BoatDef[] = [
  {
    id: 'dinghy', name: 'Dinghy', price: 0, speed: 26, turnSpeed: 2.3,
    hullColor: '#7c4a26', trimColor: '#a16207', sailColor: '#f8fafc', lanternColor: '#fde047',
    size: 1.0, desc: 'Classic starter rowboat with single sail.',
  },
  {
    id: 'sloop', name: 'Sloop', price: 1500, speed: 36, turnSpeed: 2.1,
    hullColor: '#6b3416', trimColor: '#d97706', sailColor: '#fef3c7', lanternColor: '#fb923c',
    size: 1.32, desc: 'Fast merchant ship built for island hopping.',
  },
  {
    id: 'brigantine', name: 'Brigantine', price: 7500, speed: 46, turnSpeed: 1.9,
    hullColor: '#3f2213', trimColor: '#f59e0b', sailColor: '#e0f2fe', lanternColor: '#38bdf8',
    size: 1.68, desc: 'Twin-mast pirate cruiser with gilded bow.',
  },
  {
    id: 'miracle', name: 'Miracle Ship', price: 22000, speed: 58, turnSpeed: 2.4,
    hullColor: '#1e1b4b', trimColor: '#facc15', sailColor: '#fdf4ff', lanternColor: '#c084fc',
    size: 1.85, desc: 'Mythical golden flagship that cuts through waves.',
  },
];

export const BOAT_BY_ID: Record<string, BoatDef> = Object.fromEntries(
  BOATS.map((b) => [b.id, b])
);

// 10 Iconic First Sea Islands arranged in an open ocean archipelago
export const ISLANDS: IslandDef[] = [
  {
    id: 'starter', name: 'Pirate Starter', theme: 'starter',
    x: 0, z: 0, y: 2.2, radius: 34, levelRange: 'Lv. 1–10', recommendedLevel: 1,
    groundColor: '#4d9b44', beachColor: '#ebd09a', cliffColor: '#7a6754', accentColor: '#ef4444',
    dockAngle: Math.PI * 0.5,
    hasFruitDealer: true, hasBoatDealer: true, hasRaceDealer: true,
    questKills: 4, questRewardXp: 120, questRewardBeli: 600,
    enemy: {
      id: 'bandit', name: 'Bandit', level: 5, hp: 90, damage: 9, xp: 45, beli: 140,
      bodyColor: '#b91c1c', accentColor: '#fde68a', scale: 1.0, count: 5,
    },
  },
  {
    id: 'jungle', name: 'Jungle', theme: 'jungle',
    x: -95, z: -72, y: 2.8, radius: 36, levelRange: 'Lv. 15–30', recommendedLevel: 15,
    groundColor: '#2d7a36', beachColor: '#e6c98e', cliffColor: '#6b6355', accentColor: '#f59e0b',
    dockAngle: Math.PI * 0.25,
    hasFruitDealer: true, hasBoatDealer: true,
    questKills: 4, questRewardXp: 240, questRewardBeli: 1100,
    enemy: {
      id: 'monkey', name: 'Monkey', level: 18, hp: 160, damage: 14, xp: 80, beli: 260,
      bodyColor: '#78350f', accentColor: '#f59e0b', scale: 0.95, count: 5,
    },
    boss: {
      id: 'gorilla-king', name: 'Gorilla King', level: 25, hp: 560, damage: 24, xp: 340, beli: 1800,
      isBoss: true, bodyColor: '#27272a', accentColor: '#facc15', scale: 1.65, count: 1,
    },
  },
  {
    id: 'pirate-village', name: 'Pirate Village', theme: 'pirate',
    x: 105, z: -68, y: 2.4, radius: 34, levelRange: 'Lv. 30–55', recommendedLevel: 30,
    groundColor: '#569148', beachColor: '#e9cf9c', cliffColor: '#756657', accentColor: '#dc2626',
    dockAngle: Math.PI * 0.72,
    hasBoatDealer: true,
    questKills: 5, questRewardXp: 420, questRewardBeli: 1800,
    enemy: {
      id: 'pirate', name: 'Pirate', level: 35, hp: 250, damage: 18, xp: 130, beli: 420,
      bodyColor: '#1d4ed8', accentColor: '#ef4444', scale: 1.05, count: 5,
    },
    boss: {
      id: 'clown-boss', name: 'Bobby the Clown', level: 55, hp: 900, damage: 30, xp: 620, beli: 3200,
      isBoss: true, bodyColor: '#dc2626', accentColor: '#38bdf8', scale: 1.5, count: 1,
    },
  },
  {
    id: 'desert', name: 'Desert', theme: 'desert',
    x: 158, z: 58, y: 2.5, radius: 38, levelRange: 'Lv. 60–90', recommendedLevel: 60,
    groundColor: '#e0b363', beachColor: '#f0d295', cliffColor: '#b88342', accentColor: '#d97706',
    dockAngle: Math.PI,
    hasBoatDealer: true,
    questKills: 5, questRewardXp: 680, questRewardBeli: 2600,
    enemy: {
      id: 'desert-bandit', name: 'Desert Bandit', level: 65, hp: 380, damage: 24, xp: 195, beli: 620,
      bodyColor: '#b45309', accentColor: '#fef3c7', scale: 1.05, count: 5,
    },
  },
  {
    id: 'frozen', name: 'Frozen Village', theme: 'frozen',
    x: -18, z: -185, y: 3.4, radius: 35, levelRange: 'Lv. 90–120', recommendedLevel: 90,
    groundColor: '#e2f1ff', beachColor: '#c3e0fa', cliffColor: '#6994bd', accentColor: '#0ea5e9',
    dockAngle: Math.PI * 0.5,
    hasBoatDealer: true, hasRaceDealer: true,
    questKills: 5, questRewardXp: 980, questRewardBeli: 3600,
    enemy: {
      id: 'snow-bandit', name: 'Snow Bandit', level: 95, hp: 540, damage: 30, xp: 280, beli: 850,
      bodyColor: '#0284c7', accentColor: '#f0f9ff', scale: 1.08, count: 5,
    },
    boss: {
      id: 'yeti-boss', name: 'Yeti Boss', level: 110, hp: 1650, damage: 42, xp: 980, beli: 5500,
      isBoss: true, bodyColor: '#e0f2fe', accentColor: '#38bdf8', scale: 1.85, count: 1,
    },
  },
  {
    id: 'marine-fortress', name: 'Marine Fortress', theme: 'marine',
    x: 92, z: 145, y: 3.0, radius: 37, levelRange: 'Lv. 120–150', recommendedLevel: 120,
    groundColor: '#7a8a99', beachColor: '#d9c6a3', cliffColor: '#4b5563', accentColor: '#2563eb',
    dockAngle: -Math.PI * 0.72,
    hasBoatDealer: true,
    questKills: 5, questRewardXp: 1350, questRewardBeli: 4800,
    enemy: {
      id: 'marine', name: 'Chief Petty Officer', level: 125, hp: 760, damage: 36, xp: 390, beli: 1150,
      bodyColor: '#f8fafc', accentColor: '#1d4ed8', scale: 1.06, count: 5,
    },
    boss: {
      id: 'vice-admiral', name: 'Vice Admiral', level: 140, hp: 2200, damage: 50, xp: 1400, beli: 7200,
      isBoss: true, bodyColor: '#1e3a8a', accentColor: '#facc15', scale: 1.6, count: 1,
    },
  },
  {
    id: 'skylands', name: 'Skylands', theme: 'sky',
    x: -168, z: 24, y: 12.5, radius: 36, levelRange: 'Lv. 150–200', recommendedLevel: 150,
    groundColor: '#f8fafc', beachColor: '#e0f2fe', cliffColor: '#cbd5e1', accentColor: '#facc15',
    dockAngle: 0,
    hasFruitDealer: true,
    questKills: 5, questRewardXp: 1850, questRewardBeli: 6500,
    enemy: {
      id: 'sky-bandit', name: 'Sky Bandit', level: 155, hp: 960, damage: 42, xp: 520, beli: 1500,
      bodyColor: '#eab308', accentColor: '#ffffff', scale: 1.08, count: 5,
    },
    boss: {
      id: 'thunder-god', name: 'Thunder God', level: 200, hp: 3100, damage: 64, xp: 2200, beli: 11000,
      isBoss: true, bodyColor: '#38bdf8', accentColor: '#fde047', scale: 1.75, count: 1,
    },
  },
  {
    id: 'colosseum', name: 'Colosseum', theme: 'colosseum',
    x: -108, z: 142, y: 2.8, radius: 34, levelRange: 'Lv. 225–275', recommendedLevel: 225,
    groundColor: '#c9a66b', beachColor: '#e6d0a2', cliffColor: '#8d7355', accentColor: '#ef4444',
    dockAngle: -Math.PI * 0.25,
    questKills: 5, questRewardXp: 2450, questRewardBeli: 8500,
    enemy: {
      id: 'gladiator', name: 'Gladiator', level: 250, hp: 1350, damage: 52, xp: 710, beli: 2100,
      bodyColor: '#7f1d1d', accentColor: '#fbbf24', scale: 1.12, count: 5,
    },
  },
  {
    id: 'magma-village', name: 'Magma Village', theme: 'magma',
    x: -195, z: -145, y: 3.2, radius: 37, levelRange: 'Lv. 300–375', recommendedLevel: 300,
    groundColor: '#3b2b2b', beachColor: '#5c4138', cliffColor: '#231717', accentColor: '#f97316',
    dockAngle: Math.PI * 0.22,
    hasBoatDealer: true,
    questKills: 5, questRewardXp: 3400, questRewardBeli: 11500,
    enemy: {
      id: 'military-soldier', name: 'Magma Guard', level: 325, hp: 1850, damage: 64, xp: 980, beli: 2800,
      bodyColor: '#1c1917', accentColor: '#f97316', scale: 1.12, count: 5,
    },
    boss: {
      id: 'magma-admiral', name: 'Magma Admiral', level: 360, hp: 4600, damage: 78, xp: 3400, beli: 16500,
      isBoss: true, bodyColor: '#7c2d12', accentColor: '#facc15', scale: 1.8, count: 1,
    },
  },
  {
    id: 'fountain-city', name: 'Fountain City', theme: 'fountain',
    x: 158, z: -175, y: 3.0, radius: 38, levelRange: 'Lv. 625–700', recommendedLevel: 600,
    groundColor: '#5fa366', beachColor: '#ded6c1', cliffColor: '#64748b', accentColor: '#38bdf8',
    dockAngle: Math.PI * 0.65,
    hasFruitDealer: true, hasBoatDealer: true, hasRaceDealer: true,
    questKills: 5, questRewardXp: 5200, questRewardBeli: 18000,
    enemy: {
      id: 'galley-pirate', name: 'Galley Captain', level: 650, hp: 2800, damage: 82, xp: 1600, beli: 4500,
      bodyColor: '#0f172a', accentColor: '#38bdf8', scale: 1.15, count: 5,
    },
    boss: {
      id: 'cyborg-boss', name: 'Cyborg King', level: 700, hp: 6800, damage: 98, xp: 5200, beli: 24000,
      isBoss: true, bodyColor: '#0ea5e9', accentColor: '#f43f5e', scale: 1.9, count: 1,
    },
  },
];

export const ISLAND_BY_ID: Record<string, IslandDef> = Object.fromEntries(
  ISLANDS.map((i) => [i.id, i])
);

export function rollFruitCostForLevel(level: number): number {
  return Math.max(250, Math.min(25000, Math.round(250 + (level - 1) * 35)));
}

export const RACE_ROLL_COST = 1200;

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
    beli: 1000,
    statPoints: 3,
    stats: { melee: 1, defense: 1, sword: 1, fruit: 1 },
    equippedFruit: 'flame', // start with Flame so players can immediately feel fruit skills!
    storedFruits: ['rocket', 'ice'],
    race: 'human',
    ownedBoats: ['dinghy'],
    activeBoat: 'dinghy',
    spawnIsland: 'starter',
    activeQuest: null,
    totalRolls: 0,
    totalDefeated: 0,
    chestsOpened: 0,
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
      storedFruits: Array.isArray(parsed.storedFruits)
        ? parsed.storedFruits.filter((id) => Boolean(FRUIT_BY_ID[id]))
        : def.storedFruits,
      ownedBoats: Array.isArray(parsed.ownedBoats) && parsed.ownedBoats.length > 0
        ? parsed.ownedBoats.filter((id) => Boolean(BOAT_BY_ID[id]))
        : ['dinghy'],
      equippedFruit: parsed.equippedFruit && FRUIT_BY_ID[parsed.equippedFruit] ? parsed.equippedFruit : null,
      race: parsed.race && RACE_BY_ID[parsed.race] ? parsed.race : 'human',
      spawnIsland: parsed.spawnIsland && ISLAND_BY_ID[parsed.spawnIsland] ? parsed.spawnIsland : 'starter',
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
