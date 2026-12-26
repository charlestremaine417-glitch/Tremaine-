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
  specialKind: 'rush' | 'repulse' | 'cleave' | 'vortex' | 'supernova';
}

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
    specialKind: 'cleave',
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
];

export const BEY_SPIN_COST_SINGLE = 150;
export const BEY_SPIN_COST_FIVE = 650;

export interface BeyCollectionState {
  unlockedIds: string[];
  equippedId: string;
  totalRolls: number;
}

const STORAGE_KEY = 'bey_reyvles_collection_v1';

export function loadBeyCollection(): BeyCollectionState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { unlockedIds: ['valkyrie_edge'], equippedId: 'valkyrie_edge', totalRolls: 0 };
    const p = JSON.parse(raw) as Partial<BeyCollectionState>;
    const ids = Array.from(
      new Set<string>(['valkyrie_edge', ...(Array.isArray(p.unlockedIds) ? p.unlockedIds : [])])
    );
    const equipped =
      typeof p.equippedId === 'string' && ids.includes(p.equippedId) ? p.equippedId : 'valkyrie_edge';
    return {
      unlockedIds: ids,
      equippedId: equipped,
      totalRolls: Math.max(0, Number(p.totalRolls) || 0),
    };
  } catch {
    return { unlockedIds: ['valkyrie_edge'], equippedId: 'valkyrie_edge', totalRolls: 0 };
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
