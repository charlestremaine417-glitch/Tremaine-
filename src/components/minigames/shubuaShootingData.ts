export type BallRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type BallPowerKind =
  | 'dash-dunk'
  | 'boogie-swap'
  | 'lightning-ankle'
  | 'jackpot-hot'
  | 'agito-oop'
  | 'limitless-three'
  | 'cleave-dunk'
  | 'admin-nova';

export interface BallSorcererStyle {
  id: string;
  name: string;
  title: string;
  rarity: BallRarity;
  primaryColor: string;
  accentColor: string;
  jerseyColor: string;
  skinColor: string;
  hairColor: string;
  speed: number;
  shooting: number;
  dunk: number;
  handles: number;
  powerName: string;
  powerDesc: string;
  powerKind: BallPowerKind;
  powerCooldown: number;
}

export const BALL_RARITY_META: Record<
  BallRarity,
  { label: string; color: string; bg: string; odds: number; refund: number }
> = {
  common: { label: 'Common', color: '#cbd5e1', bg: '#1e293b', odds: 0.34, refund: 35 },
  rare: { label: 'Rare', color: '#38bdf8', bg: '#082f49', odds: 0.30, refund: 65 },
  epic: { label: 'Epic', color: '#c084fc', bg: '#3b0764', odds: 0.20, refund: 110 },
  legendary: { label: 'Legendary', color: '#facc15', bg: '#422006', odds: 0.12, refund: 200 },
  mythic: { label: 'MYTHIC', color: '#fb7185', bg: '#4c0519', odds: 0.04, refund: 350 },
};

export const SHUBUA_STYLES: BallSorcererStyle[] = [
  {
    id: 'rookie_striker',
    name: 'Shibuya Hoops',
    title: 'Street Baller',
    rarity: 'common',
    primaryColor: '#38bdf8',
    accentColor: '#f8fafc',
    jerseyColor: '#1e3a8a',
    skinColor: '#f1c2a7',
    hairColor: '#0f172a',
    speed: 72,
    shooting: 70,
    dunk: 72,
    handles: 74,
    powerName: 'Quick First Step',
    powerDesc: 'Explosive rim slash burst toward the basket.',
    powerKind: 'dash-dunk',
    powerCooldown: 9,
  },
  {
    id: 'yuji_dunker',
    name: 'Yuji Itadori',
    title: 'Black Flash Dunker',
    rarity: 'rare',
    primaryColor: '#ef4444',
    accentColor: '#09090b',
    jerseyColor: '#991b1b',
    skinColor: '#f5ccb8',
    hairColor: '#fb7185',
    speed: 82,
    shooting: 75,
    dunk: 92,
    handles: 78,
    powerName: 'Black Flash Slam',
    powerDesc: 'Red-black lightning dunk worth +1 bonus point.',
    powerKind: 'dash-dunk',
    powerCooldown: 10,
  },
  {
    id: 'todo_swap',
    name: 'Aoi Todo',
    title: 'Boogie Swap Guard',
    rarity: 'rare',
    primaryColor: '#f59e0b',
    accentColor: '#fef08a',
    jerseyColor: '#1c1917',
    skinColor: '#e5b08f',
    hairColor: '#111827',
    speed: 78,
    shooting: 79,
    dunk: 84,
    handles: 86,
    powerName: 'Boogie Woogie',
    powerDesc: 'Claps to swap defenders off-balance and open your shot.',
    powerKind: 'boogie-swap',
    powerCooldown: 9.5,
  },
  {
    id: 'kashimo_bolt',
    name: 'Kashimo',
    title: 'Lightning Handles',
    rarity: 'epic',
    primaryColor: '#22d3ee',
    accentColor: '#e0f2fe',
    jerseyColor: '#0e7490',
    skinColor: '#f7d6c4',
    hairColor: '#67e8f9',
    speed: 93,
    shooting: 85,
    dunk: 84,
    handles: 96,
    powerName: 'Volt Ankle-Snap',
    powerDesc: 'Teleports past the defender with an instant ankle-breaker.',
    powerKind: 'lightning-ankle',
    powerCooldown: 9,
  },
  {
    id: 'hakari_jackpot',
    name: 'Hakari',
    title: 'Jackpot Hot Hand',
    rarity: 'epic',
    primaryColor: '#10b981',
    accentColor: '#facc15',
    jerseyColor: '#065f46',
    skinColor: '#f3c6ae',
    hairColor: '#d97706',
    speed: 85,
    shooting: 92,
    dunk: 86,
    handles: 88,
    powerName: '777 Fever',
    powerDesc: 'Massive green-release window & double speed for 6s.',
    powerKind: 'jackpot-hot',
    powerCooldown: 12,
  },
  {
    id: 'meguna_agito',
    name: 'Meguna',
    title: 'Agito Alley-Oop',
    rarity: 'legendary',
    primaryColor: '#a855f7',
    accentColor: '#facc15',
    jerseyColor: '#1e1b4b',
    skinColor: '#f7d0c4',
    hairColor: '#090d16',
    speed: 92,
    shooting: 91,
    dunk: 95,
    handles: 93,
    powerName: 'Agito Sky-Oop',
    powerDesc: 'Shadow wing launch into an electric poster slam.',
    powerKind: 'agito-oop',
    powerCooldown: 9.5,
  },
  {
    id: 'gojo_limitless',
    name: 'Satoru Gojo',
    title: 'Limitless Pull-Up',
    rarity: 'legendary',
    primaryColor: '#38bdf8',
    accentColor: '#a855f7',
    jerseyColor: '#0c4a6e',
    skinColor: '#fae2d8',
    hairColor: '#e2e8f0',
    speed: 94,
    shooting: 99,
    dunk: 90,
    handles: 95,
    powerName: 'Hollow Deep 3',
    powerDesc: 'Guaranteed swish 3-pointer from anywhere on the court.',
    powerKind: 'limitless-three',
    powerCooldown: 11,
  },
  {
    id: 'heian_poster',
    name: 'Heian Sukuna',
    title: 'Cleave Posterizer',
    rarity: 'mythic',
    primaryColor: '#dc2626',
    accentColor: '#facc15',
    jerseyColor: '#450a0a',
    skinColor: '#f5cbbf',
    hairColor: '#9f1239',
    speed: 97,
    shooting: 95,
    dunk: 100,
    handles: 96,
    powerName: 'World-Cut Dunk',
    powerDesc: 'Crimson blink from mid-court into an unstoppable 4-point jam.',
    powerKind: 'cleave-dunk',
    powerCooldown: 10,
  },
  {
    id: 'admin_creator',
    name: 'ADMIN',
    title: 'Zero-Gravity Owner',
    rarity: 'mythic',
    primaryColor: '#facc15',
    accentColor: '#ef4444',
    jerseyColor: '#18181b',
    skinColor: '#f7d0c4',
    hairColor: '#0f172a',
    speed: 100,
    shooting: 100,
    dunk: 100,
    handles: 100,
    powerName: 'Creator Meteor Dunk',
    powerDesc: 'Freezes defender, drops ankles, and slams a golden 4-pt meteor.',
    powerKind: 'admin-nova',
    powerCooldown: 8.5,
  },
];

export const BALL_SPIN_COST_SINGLE = 150;
export const BALL_SPIN_COST_FIVE = 650;

export interface BallCollectionState {
  unlockedIds: string[];
  equippedId: string;
  totalRolls: number;
}

const STORAGE_KEY = 'shubua_shooting_collection_v1';

export function loadBallCollection(): BallCollectionState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { unlockedIds: ['rookie_striker'], equippedId: 'rookie_striker', totalRolls: 0 };
    const p = JSON.parse(raw) as Partial<BallCollectionState>;
    const ids = Array.from(
      new Set<string>(['rookie_striker', ...(Array.isArray(p.unlockedIds) ? p.unlockedIds : [])])
    );
    const equipped =
      typeof p.equippedId === 'string' && ids.includes(p.equippedId) ? p.equippedId : 'rookie_striker';
    return {
      unlockedIds: ids,
      equippedId: equipped,
      totalRolls: Math.max(0, Number(p.totalRolls) || 0),
    };
  } catch {
    return { unlockedIds: ['rookie_striker'], equippedId: 'rookie_striker', totalRolls: 0 };
  }
}

export function saveBallCollection(next: BallCollectionState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function getBallStyleById(id: string): BallSorcererStyle {
  return SHUBUA_STYLES.find((s) => s.id === id) ?? SHUBUA_STYLES[0];
}

export function rollBallStyle(): BallSorcererStyle {
  const r = Math.random();
  let rarity: BallRarity = 'common';
  if (r < 0.04) rarity = 'mythic';
  else if (r < 0.16) rarity = 'legendary';
  else if (r < 0.36) rarity = 'epic';
  else if (r < 0.66) rarity = 'rare';
  const pool = SHUBUA_STYLES.filter((s) => s.rarity === rarity);
  const pickPool = pool.length > 0 ? pool : SHUBUA_STYLES;
  return pickPool[Math.floor(Math.random() * pickPool.length)];
}
