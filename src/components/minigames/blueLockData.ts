export type EgoRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type EgoWeaponKind =
  | 'direct_shot'
  | 'monster_dribble'
  | 'godspeed_sprint'
  | 'power_knuckle'
  | 'black_hole_trap'
  | 'king_chop'
  | 'curve_shot'
  | 'dragon_drive'
  | 'beautiful_pass'
  | 'kaiser_impact';

export interface EgoistStyle {
  id: string;
  name: string;
  title: string;
  rarity: EgoRarity;
  primaryColor: string;
  accentColor: string;
  auraColor: string;
  speed: number;
  shoot: number;
  dribble: number;
  curve: number;
  weaponName: string;
  weaponDesc: string;
  weaponKind: EgoWeaponKind;
}

export const EGO_RARITY_META: Record<
  EgoRarity,
  { label: string; color: string; bg: string; odds: number; refund: number }
> = {
  common: { label: 'Common', color: '#cbd5e1', bg: '#1e293b', odds: 0.34, refund: 35 },
  rare: { label: 'Rare', color: '#38bdf8', bg: '#082f49', odds: 0.30, refund: 65 },
  epic: { label: 'Epic', color: '#c084fc', bg: '#3b0764', odds: 0.20, refund: 110 },
  legendary: { label: 'Legendary', color: '#facc15', bg: '#422006', odds: 0.12, refund: 200 },
  mythic: { label: 'WORLD CLASS', color: '#fb7185', bg: '#4c0519', odds: 0.04, refund: 350 },
};

export const BLUE_LOCK_STYLES: EgoistStyle[] = [
  // Common (3)
  {
    id: 'isagi_yoichi',
    name: 'Yoichi Isagi',
    title: 'Spatial Striker',
    rarity: 'common',
    primaryColor: '#1d4ed8',
    accentColor: '#38bdf8',
    auraColor: '#60a5fa',
    speed: 78,
    shoot: 82,
    dribble: 74,
    curve: 70,
    weaponName: 'Direct Shot',
    weaponDesc: 'Instant zero-charge laser volley aimed at the open corner.',
    weaponKind: 'direct_shot',
  },
  {
    id: 'raichi_jingo',
    name: 'Jingo Raichi',
    title: 'Relentless Press',
    rarity: 'common',
    primaryColor: '#0284c7',
    accentColor: '#facc15',
    auraColor: '#38bdf8',
    speed: 76,
    shoot: 72,
    dribble: 70,
    curve: 65,
    weaponName: 'Power Knuckle',
    weaponDesc: 'Crushing low knuckle drive that rips past defenders.',
    weaponKind: 'power_knuckle',
  },
  {
    id: 'igarashi_gurimu',
    name: 'Gurimu Igarashi',
    title: 'Malice Feint',
    rarity: 'common',
    primaryColor: '#475569',
    accentColor: '#94a3b8',
    auraColor: '#cbd5e1',
    speed: 72,
    shoot: 70,
    dribble: 75,
    curve: 68,
    weaponName: 'Slip Feint',
    weaponDesc: 'Sudden body-shift dribble that freezes nearby markers.',
    weaponKind: 'monster_dribble',
  },
  // Rare (3)
  {
    id: 'bachira_meguru',
    name: 'Meguru Bachira',
    title: 'Monster Dribbler',
    rarity: 'rare',
    primaryColor: '#facc15',
    accentColor: '#1e293b',
    auraColor: '#fde047',
    speed: 86,
    shoot: 78,
    dribble: 95,
    curve: 82,
    weaponName: 'Monster Elastico',
    weaponDesc: 'Lightning zig-zag ankle-breaker leaving defenders stunned.',
    weaponKind: 'monster_dribble',
  },
  {
    id: 'chigiri_hyoma',
    name: 'Hyoma Chigiri',
    title: 'Red Panther',
    rarity: 'rare',
    primaryColor: '#e11d48',
    accentColor: '#fda4af',
    auraColor: '#fb7185',
    speed: 98,
    shoot: 78,
    dribble: 84,
    curve: 80,
    weaponName: 'Godspeed Burst',
    weaponDesc: 'Blazing red-streak sprint straight past the defensive line.',
    weaponKind: 'godspeed_sprint',
  },
  {
    id: 'kunigami_rensuke',
    name: 'Rensuke Kunigami',
    title: 'Wild Card Hero',
    rarity: 'rare',
    primaryColor: '#ea580c',
    accentColor: '#fed7aa',
    auraColor: '#f97316',
    speed: 80,
    shoot: 93,
    dribble: 74,
    curve: 70,
    weaponName: 'Knuckleball Cannon',
    weaponDesc: 'Thunderbolt left-footed cannon blasting the goalkeeper back.',
    weaponKind: 'power_knuckle',
  },
  // Epic (3)
  {
    id: 'nagi_seishiro',
    name: 'Seishiro Nagi',
    title: 'Trapping Genius',
    rarity: 'epic',
    primaryColor: '#e2e8f0',
    accentColor: '#38bdf8',
    auraColor: '#cbd5e1',
    speed: 82,
    shoot: 92,
    dribble: 90,
    curve: 86,
    weaponName: 'Black Hole Trap',
    weaponDesc: 'Kills momentum, pulls the ball tight, and whips a crisp volley.',
    weaponKind: 'black_hole_trap',
  },
  {
    id: 'barou_shoei',
    name: 'Shoei Barou',
    title: 'The King',
    rarity: 'epic',
    primaryColor: '#991b1b',
    accentColor: '#ef4444',
    auraColor: '#dc2626',
    speed: 84,
    shoot: 95,
    dribble: 86,
    curve: 82,
    weaponName: 'King Chop Feint',
    weaponDesc: 'Brutal chop cutback that drops defenders and blasts top-bins.',
    weaponKind: 'king_chop',
  },
  {
    id: 'yukimiya_kenyu',
    name: 'Kenyu Yukimiya',
    title: '1v1 Emperor',
    rarity: 'epic',
    primaryColor: '#0f766e',
    accentColor: '#2dd4bf',
    auraColor: '#5eead4',
    speed: 90,
    shoot: 86,
    dribble: 94,
    curve: 90,
    weaponName: 'Gyro Shot',
    weaponDesc: 'Heavy topspin banana shot that dips under the crossbar.',
    weaponKind: 'curve_shot',
  },
  // Legendary (3)
  {
    id: 'rin_itoshi',
    name: 'Rin Itoshi',
    title: 'Puppet Master',
    rarity: 'legendary',
    primaryColor: '#0d9488',
    accentColor: '#5eead4',
    auraColor: '#14b8a6',
    speed: 90,
    shoot: 97,
    dribble: 92,
    curve: 99,
    weaponName: 'Destroyer Curve',
    weaponDesc: 'Wicked curling trivelas bending completely around the keeper.',
    weaponKind: 'curve_shot',
  },
  {
    id: 'shidou_ryusei',
    name: 'Ryusei Shidou',
    title: 'Demon Striker',
    rarity: 'legendary',
    primaryColor: '#db2777',
    accentColor: '#f472b6',
    auraColor: '#ec4899',
    speed: 92,
    shoot: 99,
    dribble: 86,
    curve: 92,
    weaponName: 'Big Bang Drive',
    weaponDesc: 'Acrobatic leaping rocket volley erupting with pink lightning.',
    weaponKind: 'dragon_drive',
  },
  {
    id: 'sae_itoshi',
    name: 'Sae Itoshi',
    title: 'New Gen XI',
    rarity: 'legendary',
    primaryColor: '#be123c',
    accentColor: '#fde047',
    auraColor: '#fb7185',
    speed: 94,
    shoot: 94,
    dribble: 98,
    curve: 98,
    weaponName: 'Counter Elastic',
    weaponDesc: 'Silky passive-destroying burst setting up an unstoppable curler.',
    weaponKind: 'beautiful_pass',
  },
  // Mythic / World Class (2)
  {
    id: 'michael_kaiser',
    name: 'Michael Kaiser',
    title: 'German Emperor',
    rarity: 'mythic',
    primaryColor: '#2563eb',
    accentColor: '#facc15',
    auraColor: '#3b82f6',
    speed: 96,
    shoot: 100,
    dribble: 95,
    curve: 99,
    weaponName: 'Kaiser Impact',
    weaponDesc: 'Fastest swing in the world — unstoppable blue-gold missile.',
    weaponKind: 'kaiser_impact',
  },
  {
    id: 'isagi_metavision',
    name: 'Isagi · Metavision',
    title: 'Awakened Egoist',
    rarity: 'mythic',
    primaryColor: '#1e3a8a',
    accentColor: '#22d3ee',
    auraColor: '#00f5ff',
    speed: 96,
    shoot: 99,
    dribble: 96,
    curve: 96,
    weaponName: 'Two-Gun Volley',
    weaponDesc: 'Fake-shot feint into an instantaneous laser-blue Direct Shot!',
    weaponKind: 'kaiser_impact',
  },
];

export const EGO_SPIN_COST_SINGLE = 150;
export const EGO_SPIN_COST_FIVE = 650;

export interface EgoCollectionState {
  unlockedIds: string[];
  equippedId: string;
  totalRolls: number;
}

const STORAGE_KEY = 'blue_lock_ego_collection_v1';

export function loadEgoCollection(): EgoCollectionState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { unlockedIds: ['isagi_yoichi'], equippedId: 'isagi_yoichi', totalRolls: 0 };
    const p = JSON.parse(raw) as Partial<EgoCollectionState>;
    const ids = Array.from(
      new Set<string>(['isagi_yoichi', ...(Array.isArray(p.unlockedIds) ? p.unlockedIds : [])])
    );
    const equipped =
      typeof p.equippedId === 'string' && ids.includes(p.equippedId) ? p.equippedId : 'isagi_yoichi';
    return {
      unlockedIds: ids,
      equippedId: equipped,
      totalRolls: Math.max(0, Number(p.totalRolls) || 0),
    };
  } catch {
    return { unlockedIds: ['isagi_yoichi'], equippedId: 'isagi_yoichi', totalRolls: 0 };
  }
}

export function saveEgoCollection(next: EgoCollectionState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function getEgoStyleById(id: string): EgoistStyle {
  return BLUE_LOCK_STYLES.find((s) => s.id === id) ?? BLUE_LOCK_STYLES[0];
}

export function rollEgoStyle(): EgoistStyle {
  const r = Math.random();
  let rarity: EgoRarity = 'common';
  if (r < 0.04) rarity = 'mythic';
  else if (r < 0.16) rarity = 'legendary';
  else if (r < 0.36) rarity = 'epic';
  else if (r < 0.66) rarity = 'rare';
  const pool = BLUE_LOCK_STYLES.filter((s) => s.rarity === rarity);
  const pickPool = pool.length > 0 ? pool : BLUE_LOCK_STYLES;
  return pickPool[Math.floor(Math.random() * pickPool.length)];
}
