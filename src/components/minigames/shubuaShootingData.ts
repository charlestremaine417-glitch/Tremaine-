export type BallRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type BallPowerKind =
  | 'dash-dunk'
  | 'boogie-swap'
  | 'lightning-ankle'
  | 'jackpot-hot'
  | 'agito-oop'
  | 'limitless-three'
  | 'cleave-dunk'
  | 'admin-nova'
  | 'crimson-stepback'
  | 'shadow-phantom';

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
  common: { label: 'Common', color: '#cbd5e1', bg: '#1e293b', odds: 0.30, refund: 35 },
  rare: { label: 'Rare', color: '#38bdf8', bg: '#082f49', odds: 0.30, refund: 65 },
  epic: { label: 'Epic', color: '#c084fc', bg: '#3b0764', odds: 0.22, refund: 110 },
  legendary: { label: 'Legendary', color: '#facc15', bg: '#422006', odds: 0.13, refund: 200 },
  mythic: { label: 'MYTHIC', color: '#fb7185', bg: '#4c0519', odds: 0.05, refund: 350 },
};

export const SHUBUA_STYLES: BallSorcererStyle[] = [
  { id: 'rookie_striker', name: 'Shibuya Hoops', title: 'Street Baller', rarity: 'common', primaryColor: '#38bdf8', accentColor: '#f8fafc', jerseyColor: '#1e3a8a', skinColor: '#f1c2a7', hairColor: '#0f172a', speed: 74, shooting: 72, dunk: 74, handles: 76, powerName: 'First Step', powerDesc: 'Quick explosive drive to the rack.', powerKind: 'dash-dunk', powerCooldown: 9 },
  { id: 'nanami_ratio', name: 'Nanami', title: '7:3 Midrange', rarity: 'common', primaryColor: '#eab308', accentColor: '#f8fafc', jerseyColor: '#713f12', skinColor: '#f2c8ae', hairColor: '#fde047', speed: 74, shooting: 82, dunk: 75, handles: 74, powerName: 'Ratio Pull-Up', powerDesc: 'Precision stepback jumper that clears space.', powerKind: 'crimson-stepback', powerCooldown: 9 },
  { id: 'maki_rim', name: 'Maki Zenin', title: 'Iron Rim Runner', rarity: 'common', primaryColor: '#22c55e', accentColor: '#dcfce7', jerseyColor: '#14532d', skinColor: '#e8b698', hairColor: '#052e16', speed: 84, shooting: 68, dunk: 85, handles: 78, powerName: 'Spear Cut', powerDesc: 'High-velocity cut straight down the lane.', powerKind: 'dash-dunk', powerCooldown: 8.5 },
  { id: 'yuji_dunker', name: 'Yuji Itadori', title: 'Black Flash Dunker', rarity: 'rare', primaryColor: '#ef4444', accentColor: '#09090b', jerseyColor: '#991b1b', skinColor: '#f5ccb8', hairColor: '#fb7185', speed: 84, shooting: 76, dunk: 93, handles: 80, powerName: 'Black Flash Slam', powerDesc: 'Red-black lightning dunk worth +1 bonus pt.', powerKind: 'dash-dunk', powerCooldown: 9.5 },
  { id: 'todo_swap', name: 'Aoi Todo', title: 'Boogie Swap Guard', rarity: 'rare', primaryColor: '#f59e0b', accentColor: '#fef08a', jerseyColor: '#1c1917', skinColor: '#e5b08f', hairColor: '#111827', speed: 80, shooting: 80, dunk: 85, handles: 87, powerName: 'Boogie Woogie', powerDesc: 'Claps to swap defenders off-balance instantly.', powerKind: 'boogie-swap', powerCooldown: 9 },
  { id: 'choso_arc', name: 'Choso', title: 'Crimson Arc Sniper', rarity: 'rare', primaryColor: '#dc2626', accentColor: '#fca5a5', jerseyColor: '#450a0a', skinColor: '#f3c6ae', hairColor: '#1e1b4b', speed: 81, shooting: 88, dunk: 76, handles: 84, powerName: 'Piercing Stepback', powerDesc: 'Creates huge separation into a deadly 3.', powerKind: 'crimson-stepback', powerCooldown: 9.5 },
  { id: 'mahito_shift', name: 'Mahito', title: 'Shape-Shift Cross', rarity: 'rare', primaryColor: '#3b82f6', accentColor: '#93c5fd', jerseyColor: '#172554', skinColor: '#d1d5db', hairColor: '#60a5fa', speed: 86, shooting: 79, dunk: 80, handles: 90, powerName: 'Soul Fake', powerDesc: 'Slips past defenders like a ghost.', powerKind: 'shadow-phantom', powerCooldown: 9 },
  { id: 'kashimo_bolt', name: 'Kashimo', title: 'Lightning Handles', rarity: 'epic', primaryColor: '#22d3ee', accentColor: '#e0f2fe', jerseyColor: '#0e7490', skinColor: '#f7d6c4', hairColor: '#67e8f9', speed: 94, shooting: 86, dunk: 85, handles: 97, powerName: 'Volt Ankle-Snap', powerDesc: 'Teleports past the defender & breaks ankles.', powerKind: 'lightning-ankle', powerCooldown: 8.5 },
  { id: 'hakari_jackpot', name: 'Hakari', title: 'Jackpot Hot Hand', rarity: 'epic', primaryColor: '#10b981', accentColor: '#facc15', jerseyColor: '#065f46', skinColor: '#f3c6ae', hairColor: '#d97706', speed: 86, shooting: 93, dunk: 87, handles: 89, powerName: '777 Fever', powerDesc: 'Huge green window & blazing sprint for 6.5s.', powerKind: 'jackpot-hot', powerCooldown: 11.5 },
  { id: 'toji_phantom', name: 'Toji Fushiguro', title: 'Zero-CE Slasher', rarity: 'epic', primaryColor: '#a3e635', accentColor: '#18181b', jerseyColor: '#09090b', skinColor: '#ecc0a6', hairColor: '#0f172a', speed: 96, shooting: 82, dunk: 95, handles: 92, powerName: 'Phantom Blink', powerDesc: 'Vanishes behind the guard for an open rim run.', powerKind: 'shadow-phantom', powerCooldown: 8 },
  { id: 'yuta_copy', name: 'Yuta Okkotsu', title: 'Pure Love Hoops', rarity: 'epic', primaryColor: '#ec4899', accentColor: '#f8fafc', jerseyColor: '#1e293b', skinColor: '#f6d6c8', hairColor: '#0f172a', speed: 89, shooting: 90, dunk: 90, handles: 91, powerName: 'Rika Sky-Lob', powerDesc: 'Soaring pink-aura dunk bursting past blocks.', powerKind: 'agito-oop', powerCooldown: 9.5 },
  { id: 'luffy_gear5', name: 'Sun God Luffy', title: 'Bounce-Court King', rarity: 'legendary', primaryColor: '#f8fafc', accentColor: '#facc15', jerseyColor: '#b91c1c', skinColor: '#f3c6ae', hairColor: '#f8fafc', speed: 95, shooting: 88, dunk: 98, handles: 95, powerName: 'Gear 5 Stretch Dunk', powerDesc: 'Launches from anywhere into a giant golden slam.', powerKind: 'agito-oop', powerCooldown: 9 },
  { id: 'meguna_agito', name: 'Meguna', title: 'Agito Alley-Oop', rarity: 'legendary', primaryColor: '#a855f7', accentColor: '#facc15', jerseyColor: '#1e1b4b', skinColor: '#f7d0c4', hairColor: '#090d16', speed: 93, shooting: 92, dunk: 96, handles: 94, powerName: 'Agito Sky-Oop', powerDesc: 'Shadow wing launch into an electric poster slam.', powerKind: 'agito-oop', powerCooldown: 9 },
  { id: 'gojo_limitless', name: 'Satoru Gojo', title: 'Limitless Pull-Up', rarity: 'legendary', primaryColor: '#38bdf8', accentColor: '#a855f7', jerseyColor: '#0c4a6e', skinColor: '#fae2d8', hairColor: '#e2e8f0', speed: 95, shooting: 99, dunk: 91, handles: 96, powerName: 'Hollow Deep 3', powerDesc: 'Guaranteed swish 3-pointer from anywhere.', powerKind: 'limitless-three', powerCooldown: 10.5 },
  { id: 'heian_poster', name: 'Heian Sukuna', title: 'Cleave Posterizer', rarity: 'mythic', primaryColor: '#dc2626', accentColor: '#facc15', jerseyColor: '#450a0a', skinColor: '#f5cbbf', hairColor: '#9f1239', speed: 97, shooting: 96, dunk: 100, handles: 97, powerName: 'World-Cut Dunk', powerDesc: 'Crimson blink from mid-court into a 4-pt jam.', powerKind: 'cleave-dunk', powerCooldown: 9.5 },
  { id: 'admin_creator', name: 'ADMIN', title: 'Zero-Gravity Owner', rarity: 'mythic', primaryColor: '#facc15', accentColor: '#ef4444', jerseyColor: '#18181b', skinColor: '#f7d0c4', hairColor: '#0f172a', speed: 100, shooting: 100, dunk: 100, handles: 100, powerName: 'Creator Meteor', powerDesc: 'Drops ankles & slams a golden 4-pt meteor.', powerKind: 'admin-nova', powerCooldown: 8 },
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
  if (r < 0.05) rarity = 'mythic';
  else if (r < 0.18) rarity = 'legendary';
  else if (r < 0.40) rarity = 'epic';
  else if (r < 0.70) rarity = 'rare';
  const pool = SHUBUA_STYLES.filter((s) => s.rarity === rarity);
  const pickPool = pool.length > 0 ? pool : SHUBUA_STYLES;
  return pickPool[Math.floor(Math.random() * pickPool.length)];
}
