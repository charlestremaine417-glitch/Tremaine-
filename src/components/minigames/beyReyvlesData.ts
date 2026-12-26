export type BeyRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type BeyType = 'Attack' | 'Defense' | 'Stamina' | 'Balance';

export interface BeyBladeSpec {
  id: string;
  name: string;
  beyType: BeyType;
  rarity: BeyRarity;
  primaryColor: string;
  accentColor: string;
  metalColor: string;
  wingCount: number;
  attack: number;
  defense: number;
  stamina: number;
  speed: number;
  specialName: string;
  specialDesc: string;
  specialKind: 'rush' | 'repulse' | 'cleave' | 'vortex' | 'supernova' | 'drop_slam' | 'barrage' | 'aegis';
}

export const BEY_TYPE_ABILITY: Record<
  BeyType,
  {
    label: string;
    color: string;
    passiveName: string;
    passiveDesc: string;
    styleMoveName: string;
    styleMoveDesc: string;
    dashBonus: number;
    knockbackResist: number;
    rpmDrainMult: number;
    dropBonus: number;
  }
> = {
  Attack: {
    label: 'Attack',
    color: '#ef4444',
    passiveName: 'X-Treme Surge',
    passiveDesc: '+25% clash damage & huge spring Drop Attack slams.',
    styleMoveName: 'X-Dash Blitz',
    styleMoveDesc: 'Explosive homing dash that cracks burst armor.',
    dashBonus: 1.24,
    knockbackResist: 0.9,
    rpmDrainMult: 1.16,
    dropBonus: 1.38,
  },
  Defense: {
    label: 'Defense',
    color: '#10b981',
    passiveName: 'Fortress Core',
    passiveDesc: 'Resists 38% knockback & reflects recoil sparks.',
    styleMoveName: 'Counter Bastion',
    styleMoveDesc: 'Hardens armor & blasts nearby rivals backward.',
    dashBonus: 0.95,
    knockbackResist: 1.55,
    rpmDrainMult: 0.92,
    dropBonus: 1.05,
  },
  Stamina: {
    label: 'Stamina',
    color: '#38bdf8',
    passiveName: 'Perpetual Spin',
    passiveDesc: '36% slower spin drain & siphons RPM on hit.',
    styleMoveName: 'Siphon Orbit',
    styleMoveDesc: 'Magnetic spin vortex pulls rival in & steals RPM.',
    dashBonus: 1.02,
    knockbackResist: 1.08,
    rpmDrainMult: 0.64,
    dropBonus: 1.08,
  },
  Balance: {
    label: 'Balance',
    color: '#facc15',
    passiveName: 'Adaptive Gyro',
    passiveDesc: 'Scales attack, speed & spring height smoothly.',
    styleMoveName: 'Mode Shift Burst',
    styleMoveDesc: 'Shock-ring combo that boosts RPM & launches forward.',
    dashBonus: 1.12,
    knockbackResist: 1.2,
    rpmDrainMult: 0.84,
    dropBonus: 1.24,
  },
};

export const BEY_RARITY_META: Record<
  BeyRarity,
  { label: string; color: string; bg: string; odds: number; refund: number }
> = {
  common: { label: 'Common', color: '#cbd5e1', bg: '#1e293b', odds: 0.34, refund: 35 },
  rare: { label: 'Rare', color: '#38bdf8', bg: '#082f49', odds: 0.30, refund: 65 },
  epic: { label: 'Epic', color: '#c084fc', bg: '#3b0764', odds: 0.20, refund: 110 },
  legendary: { label: 'Legendary', color: '#facc15', bg: '#422006', odds: 0.12, refund: 200 },
  mythic: { label: 'MYTHIC', color: '#fb7185', bg: '#4c0519', odds: 0.04, refund: 350 },
};

export const BEY_CATALOG: BeyBladeSpec[] = [
  // Common (3)
  {
    id: 'valkyrie_edge',
    name: 'Valkyrie Edge',
    beyType: 'Attack',
    rarity: 'common',
    primaryColor: '#2563eb',
    accentColor: '#facc15',
    metalColor: '#cbd5e1',
    wingCount: 3,
    attack: 74,
    defense: 62,
    stamina: 68,
    speed: 78,
    specialName: 'Sonic Impact',
    specialDesc: 'High-speed lunge straight toward the rival Bey.',
    specialKind: 'rush',
  },
  {
    id: 'iron_knight',
    name: 'Iron Knight',
    beyType: 'Defense',
    rarity: 'common',
    primaryColor: '#475569',
    accentColor: '#38bdf8',
    metalColor: '#94a3b8',
    wingCount: 5,
    attack: 61,
    defense: 82,
    stamina: 74,
    speed: 62,
    specialName: 'Guard Stance',
    specialDesc: 'Braces steel rim and shoves attackers away.',
    specialKind: 'aegis',
  },
  {
    id: 'wizard_arrow',
    name: 'Wizard Arrow',
    beyType: 'Stamina',
    rarity: 'common',
    primaryColor: '#eab308',
    accentColor: '#fef9c3',
    metalColor: '#cbd5e1',
    wingCount: 4,
    attack: 62,
    defense: 68,
    stamina: 85,
    speed: 71,
    specialName: 'Slipstream Spin',
    specialDesc: 'Restores spin momentum with a gentle vortex.',
    specialKind: 'vortex',
  },
  // Rare (4)
  {
    id: 'shield_bastion',
    name: 'Shield Bastion',
    beyType: 'Defense',
    rarity: 'rare',
    primaryColor: '#10b981',
    accentColor: '#e2e8f0',
    metalColor: '#94a3b8',
    wingCount: 6,
    attack: 66,
    defense: 92,
    stamina: 82,
    speed: 64,
    specialName: 'Iron Fortress',
    specialDesc: 'Expands a heavy shock ring that deflects clashes.',
    specialKind: 'repulse',
  },
  {
    id: 'shadow_wolf',
    name: 'Shadow Wolf',
    beyType: 'Balance',
    rarity: 'rare',
    primaryColor: '#6366f1',
    accentColor: '#38bdf8',
    metalColor: '#64748b',
    wingCount: 4,
    attack: 79,
    defense: 75,
    stamina: 80,
    speed: 82,
    specialName: 'Lunar Fang',
    specialDesc: 'Curving pursuit dash that bites rival spin RPM.',
    specialKind: 'rush',
  },
  {
    id: 'dran_sword',
    name: 'Dran Sword',
    beyType: 'Attack',
    rarity: 'rare',
    primaryColor: '#0284c7',
    accentColor: '#e0f2fe',
    metalColor: '#e2e8f0',
    wingCount: 3,
    attack: 86,
    defense: 67,
    stamina: 72,
    speed: 88,
    specialName: 'X-Treme Upper',
    specialDesc: 'Rockets forward with twin-edge steel cleave.',
    specialKind: 'cleave',
  },
  {
    id: 'hells_scythe',
    name: 'Hells Scythe',
    beyType: 'Balance',
    rarity: 'rare',
    primaryColor: '#e11d48',
    accentColor: '#fde047',
    metalColor: '#475569',
    wingCount: 4,
    attack: 80,
    defense: 76,
    stamina: 84,
    speed: 80,
    specialName: 'Reaper Whip',
    specialDesc: 'Rapid multi-hit flurry draining enemy stamina.',
    specialKind: 'barrage',
  },
  // Epic (4)
  {
    id: 'storm_pegasus',
    name: 'Storm Pegasus',
    beyType: 'Attack',
    rarity: 'epic',
    primaryColor: '#0284c7',
    accentColor: '#f43f5e',
    metalColor: '#e2e8f0',
    wingCount: 3,
    attack: 91,
    defense: 70,
    stamina: 78,
    speed: 95,
    specialName: 'Starlight Breaker',
    specialDesc: 'Blazing meteor dive slam with massive knockback.',
    specialKind: 'drop_slam',
  },
  {
    id: 'azure_dragoon',
    name: 'Azure Dragoon',
    beyType: 'Stamina',
    rarity: 'epic',
    primaryColor: '#06b6d4',
    accentColor: '#fde047',
    metalColor: '#cbd5e1',
    wingCount: 5,
    attack: 82,
    defense: 84,
    stamina: 95,
    speed: 84,
    specialName: 'Gale Cyclone',
    specialDesc: 'Pulls the rival inward while stealing spin speed.',
    specialKind: 'vortex',
  },
  {
    id: 'viper_tail',
    name: 'Viper Tail',
    beyType: 'Attack',
    rarity: 'epic',
    primaryColor: '#65a30d',
    accentColor: '#a3e635',
    metalColor: '#334155',
    wingCount: 5,
    attack: 89,
    defense: 74,
    stamina: 79,
    speed: 92,
    specialName: 'Venom Drop',
    specialDesc: 'Launches upward and slams straight onto the rival.',
    specialKind: 'drop_slam',
  },
  {
    id: 'cobalt_drake',
    name: 'Cobalt Drake',
    beyType: 'Defense',
    rarity: 'epic',
    primaryColor: '#1d4ed8',
    accentColor: '#fb7185',
    metalColor: '#94a3b8',
    wingCount: 4,
    attack: 84,
    defense: 93,
    stamina: 86,
    speed: 82,
    specialName: 'Drake Aegis',
    specialDesc: 'Heavy cobalt barrier that flips attacks back hard.',
    specialKind: 'aegis',
  },
  // Legendary (3)
  {
    id: 'crimson_shrine',
    name: 'Crimson Shrine',
    beyType: 'Attack',
    rarity: 'legendary',
    primaryColor: '#dc2626',
    accentColor: '#facc15',
    metalColor: '#334155',
    wingCount: 4,
    attack: 98,
    defense: 82,
    stamina: 85,
    speed: 94,
    specialName: 'World Cleave Rip',
    specialDesc: 'Unleashes a crimson shock-slash shattering burst armor.',
    specialKind: 'cleave',
  },
  {
    id: 'limitless_hollow',
    name: 'Limitless Hollow',
    beyType: 'Defense',
    rarity: 'legendary',
    primaryColor: '#a855f7',
    accentColor: '#38bdf8',
    metalColor: '#e2e8f0',
    wingCount: 6,
    attack: 88,
    defense: 99,
    stamina: 94,
    speed: 88,
    specialName: 'Hollow Repulse',
    specialDesc: 'Violet-blue infinity blast hurling rivals toward pockets.',
    specialKind: 'repulse',
  },
  {
    id: 'phoenix_wing',
    name: 'Phoenix Wing',
    beyType: 'Attack',
    rarity: 'legendary',
    primaryColor: '#ea580c',
    accentColor: '#fde047',
    metalColor: '#f1f5f9',
    wingCount: 6,
    attack: 97,
    defense: 84,
    stamina: 88,
    speed: 96,
    specialName: 'Crimson Dive',
    specialDesc: 'Ignites mid-air phoenix drop smashing the stadium floor.',
    specialKind: 'drop_slam',
  },
  // Mythic (2)
  {
    id: 'solar_sovereign',
    name: 'Solar Sovereign',
    beyType: 'Balance',
    rarity: 'mythic',
    primaryColor: '#facc15',
    accentColor: '#ef4444',
    metalColor: '#fef08a',
    wingCount: 8,
    attack: 100,
    defense: 96,
    stamina: 98,
    speed: 99,
    specialName: 'Supernova Burst',
    specialDesc: 'Golden bit-beast detonation draining RPM and armor at once.',
    specialKind: 'supernova',
  },
  {
    id: 'impact_drake_apex',
    name: 'Impact Drake X',
    beyType: 'Attack',
    rarity: 'mythic',
    primaryColor: '#16a34a',
    accentColor: '#facc15',
    metalColor: '#0f172a',
    wingCount: 6,
    attack: 100,
    defense: 92,
    stamina: 95,
    speed: 100,
    specialName: 'Apex Drop Breaker',
    specialDesc: 'Sky-high spring meteor drop unleashing emerald lightning.',
    specialKind: 'drop_slam',
  },
];

export const BEY_SPIN_COST_SINGLE = 150;
export const BEY_SPIN_COST_FIVE = 650;

export interface BeyCollectionState {
  unlockedIds: string[];
  equippedId: string;
  totalRolls: number;
  shinyIds?: string[];
}

const STORAGE_KEY = 'bey_reyvles_collection_v1';

export function loadBeyCollection(): BeyCollectionState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { unlockedIds: ['valkyrie_edge'], equippedId: 'valkyrie_edge', totalRolls: 0, shinyIds: [] };
    const p = JSON.parse(raw) as Partial<BeyCollectionState>;
    const ids = Array.from(
      new Set<string>(['valkyrie_edge', ...(Array.isArray(p.unlockedIds) ? p.unlockedIds : [])])
    );
    const shinyIds = Array.from(
      new Set<string>(Array.isArray(p.shinyIds) ? p.shinyIds.filter((s): s is string => typeof s === 'string') : [])
    );
    const equipped =
      typeof p.equippedId === 'string' && ids.includes(p.equippedId) ? p.equippedId : 'valkyrie_edge';
    return {
      unlockedIds: ids,
      equippedId: equipped,
      totalRolls: Math.max(0, Number(p.totalRolls) || 0),
      shinyIds,
    };
  } catch {
    return { unlockedIds: ['valkyrie_edge'], equippedId: 'valkyrie_edge', totalRolls: 0, shinyIds: [] };
  }
}

export function saveBeyCollection(next: BeyCollectionState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function getBeyById(id: string): BeyBladeSpec {
  return BEY_CATALOG.find((b) => b.id === id) ?? BEY_CATALOG[0];
}

export function rollBeyBlade(): BeyBladeSpec {
  const r = Math.random();
  let rarity: BeyRarity = 'common';
  if (r < 0.04) rarity = 'mythic';
  else if (r < 0.16) rarity = 'legendary';
  else if (r < 0.36) rarity = 'epic';
  else if (r < 0.66) rarity = 'rare';
  const pool = BEY_CATALOG.filter((b) => b.rarity === rarity);
  const pickPool = pool.length > 0 ? pool : BEY_CATALOG;
  return pickPool[Math.floor(Math.random() * pickPool.length)];
}
