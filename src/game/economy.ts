import { CharacterId } from './types';

export type GachaRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type CosmeticCategory = 'skin' | 'aura' | 'domain' | 'pose';

export interface CosmeticItem {
  id: string;
  name: string;
  category: CosmeticCategory;
  rarity: GachaRarity;
  color: string;
  accent: string;
  description: string;
}

export interface GachaPullResult {
  kind: 'fighter' | 'cosmetic' | 'coins';
  rarity: GachaRarity;
  id: string;
  name: string;
  color: string;
  accent: string;
  subtitle: string;
  isDuplicate: boolean;
  refundCoins: number;
  fighterId?: CharacterId;
  category?: CosmeticCategory;
}

export interface RankTier {
  id: string;
  label: string;
  short: string;
  minElo: number;
  color: string;
  bg: string;
  aiDiff: 'casual' | 'sorcerer' | 'special-grade' | 'extreme';
}

export const RANK_TIERS: RankTier[] = [
  { id: 'bronze', label: 'Grade 4 · Bronze', short: 'G4', minElo: 0, color: '#d97706', bg: '#451a03', aiDiff: 'casual' },
  { id: 'silver', label: 'Grade 3 · Silver', short: 'G3', minElo: 180, color: '#cbd5e1', bg: '#1e293b', aiDiff: 'casual' },
  { id: 'gold', label: 'Grade 2 · Gold', short: 'G2', minElo: 400, color: '#facc15', bg: '#422006', aiDiff: 'sorcerer' },
  { id: 'platinum', label: 'Grade 1 · Platinum', short: 'G1', minElo: 680, color: '#38bdf8', bg: '#082f49', aiDiff: 'sorcerer' },
  { id: 'diamond', label: 'Special Grade', short: 'SG', minElo: 1050, color: '#c084fc', bg: '#3b0764', aiDiff: 'special-grade' },
  { id: 'honored', label: 'The Honored One', short: 'HO', minElo: 1500, color: '#22d3ee', bg: '#083344', aiDiff: 'extreme' },
  { id: 'king', label: '#1 King of Curses', short: '#1', minElo: 2000, color: '#f43f5e', bg: '#4c0519', aiDiff: 'extreme' },
];

export const TOP_RANK_ELO = 2000;
export const OWNER_ELO = 9999;
export const OWNER_EMAIL = 'charlestremaine417@gmail.com';
export const STARTER_FIGHTERS: CharacterId[] = ['yuji'];
export const SPIN_COST_SINGLE = 150;
export const SPIN_COST_FIVE = 650;

export function isOwnerEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === OWNER_EMAIL);
}

export const RARITY_META: Record<GachaRarity, { label: string; color: string; refund: number }> = {
  common: { label: 'Common', color: '#94a3b8', refund: 40 },
  rare: { label: 'Rare', color: '#38bdf8', refund: 85 },
  epic: { label: 'Epic', color: '#c084fc', refund: 160 },
  legendary: { label: 'Legendary', color: '#facc15', refund: 320 },
  mythic: { label: 'MYTHIC', color: '#f43f5e', refund: 650 },
};

export const COSMETIC_CATALOG: CosmeticItem[] = [
  // Rare Aura Trails
  { id: 'aura-crimson-bolt', name: 'Crimson Lightning Aura', category: 'aura', rarity: 'rare', color: '#ef4444', accent: '#09090b', description: 'Crackling red-black Black Flash trails.' },
  { id: 'aura-sakura-gale', name: 'Sakura Gale Aura', category: 'aura', rarity: 'common', color: '#f472b6', accent: '#fbcfe8', description: 'Drifting petal sparks on every dash.' },
  { id: 'aura-emerald-storm', name: 'Emerald Wind Aura', category: 'aura', rarity: 'rare', color: '#22c55e', accent: '#86efac', description: 'High-speed verdant energy wisps.' },
  { id: 'aura-cosmic-void', name: 'Cosmic Void Aura', category: 'aura', rarity: 'epic', color: '#6366f1', accent: '#38bdf8', description: 'Starlight galaxy trail around your fighter.' },
  { id: 'aura-golden-saiyan', name: 'Golden Super Aura', category: 'aura', rarity: 'legendary', color: '#facc15', accent: '#fef08a', description: 'Blazing golden flame pillar aura.' },
  { id: 'aura-shadow-monarch', name: 'Shadow Monarch Aura', category: 'aura', rarity: 'mythic', color: '#7c3aed', accent: '#06b6d4', description: 'Sovereign abyssal purple-cyan smoke.' },

  // Glowing Domain Colors
  { id: 'dom-abyssal-violet', name: 'Abyssal Violet Domain', category: 'domain', rarity: 'common', color: '#9333ea', accent: '#e879f9', description: 'Deep royal purple Domain shimmer.' },
  { id: 'dom-solar-flare', name: 'Solar Flare Domain', category: 'domain', rarity: 'rare', color: '#f97316', accent: '#fde047', description: 'Supernova amber barrier glow.' },
  { id: 'dom-frostbite', name: 'Frostbite Cyan Domain', category: 'domain', rarity: 'rare', color: '#06b6d4', accent: '#e0f2fe', description: 'Glacial crystalline Domain tint.' },
  { id: 'dom-blood-moon', name: 'Blood Moon Domain', category: 'domain', rarity: 'epic', color: '#dc2626', accent: '#7f1d1d', description: 'Ominous crimson eclipse energy.' },
  { id: 'dom-prism-overdrive', name: 'Prism Overdrive Domain', category: 'domain', rarity: 'legendary', color: '#ec4899', accent: '#22d3ee', description: 'Electric neon vaporwave dome.' },

  // Alternate Anime Skins
  { id: 'skin-midnight-drip', name: 'Shibuya Midnight Fit', category: 'skin', rarity: 'common', color: '#334155', accent: '#38bdf8', description: 'Sleek dark-indigo battle tint.' },
  { id: 'skin-manga-ink', name: 'Manga Monochrome', category: 'skin', rarity: 'rare', color: '#f8fafc', accent: '#0f172a', description: 'High-contrast ink showcase palette.' },
  { id: 'skin-cursed-gold', name: 'Golden Honored Skin', category: 'skin', rarity: 'epic', color: '#eab308', accent: '#fef08a', description: 'Radiant gilded prestige outfit glow.' },
  { id: 'skin-crimson-demon', name: 'Calamity Demon Skin', category: 'skin', rarity: 'legendary', color: '#e11d48', accent: '#fb7185', description: 'Fierce volcanic crimson fighter tint.' },
  { id: 'skin-heian-god', name: 'Heian Divine Skin', category: 'skin', rarity: 'mythic', color: '#c084fc', accent: '#fde047', description: 'Transcendent violet-gold aura coat.' },

  // Victory Poses / Banners
  { id: 'pose-hands-pocket', name: 'Hands in Pockets', category: 'pose', rarity: 'common', color: '#64748b', accent: '#cbd5e1', description: 'Effortless cool post-K.O. swagger.' },
  { id: 'pose-hollow-smirk', name: 'Hollow Smirk', category: 'pose', rarity: 'rare', color: '#38bdf8', accent: '#a855f7', description: 'Signature limitless champion taunt.' },
  { id: 'pose-domain-sovereign', name: 'Domain Sovereign', category: 'pose', rarity: 'epic', color: '#a855f7', accent: '#f43f5e', description: 'Crossed-arms barrier ruler frame.' },
  { id: 'pose-kings-throne', name: "King's Throne", category: 'pose', rarity: 'legendary', color: '#f59e0b', accent: '#ef4444', description: 'Commanding crimson-gold K.O. frame.' },
];

export interface EconomyState {
  coins: number;
  unlockedFighters: CharacterId[];
  unlockedCosmetics: string[];
  equippedAura: string | null;
  equippedDomain: string | null;
  equippedSkin: string | null;
  equippedPose: string | null;
  rankedElo2d: number;
  rankedElo3d: number;
  rankedWins2d: number;
  rankedLosses2d: number;
  rankedWins3d: number;
  rankedLosses3d: number;
  rankedChampionClaimed: boolean;
  ownerUnlocked?: boolean;
  adminGifted?: boolean;
  customVouchers: number;
  totalSpins: number;
}

const STORAGE_KEY = 'shibuya_economy_v1';

export const DEFAULT_ECONOMY: EconomyState = {
  coins: 300,
  unlockedFighters: ['yuji'],
  unlockedCosmetics: [],
  equippedAura: null,
  equippedDomain: null,
  equippedSkin: null,
  equippedPose: null,
  rankedElo2d: 100,
  rankedElo3d: 100,
  rankedWins2d: 0,
  rankedLosses2d: 0,
  rankedWins3d: 0,
  rankedLosses3d: 0,
  rankedChampionClaimed: false,
  customVouchers: 0,
  totalSpins: 0,
};

export function loadEconomyState(): EconomyState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ECONOMY, unlockedFighters: [...STARTER_FIGHTERS] };
    const p = JSON.parse(raw) as Partial<EconomyState>;
    const unlockedSet = new Set<CharacterId>([
      ...STARTER_FIGHTERS,
      ...(Array.isArray(p.unlockedFighters) ? p.unlockedFighters : []),
    ]);
    if (p.rankedChampionClaimed) {
      unlockedSet.add('meguna');
      unlockedSet.add('heian_sukuna');
    }
    if (p.ownerUnlocked || p.adminGifted) unlockedSet.add('admin');
    return {
      coins: typeof p.coins === 'number' && Number.isFinite(p.coins) ? Math.max(0, Math.round(p.coins)) : 300,
      unlockedFighters: Array.from(unlockedSet),
      unlockedCosmetics: Array.isArray(p.unlockedCosmetics) ? p.unlockedCosmetics : [],
      equippedAura: typeof p.equippedAura === 'string' ? p.equippedAura : null,
      equippedDomain: typeof p.equippedDomain === 'string' ? p.equippedDomain : null,
      equippedSkin: typeof p.equippedSkin === 'string' ? p.equippedSkin : null,
      equippedPose: typeof p.equippedPose === 'string' ? p.equippedPose : null,
      rankedElo2d: Math.max(0, Number(p.rankedElo2d) || 0),
      rankedElo3d: Math.max(0, Number(p.rankedElo3d) || 0),
      rankedWins2d: Math.max(0, Number(p.rankedWins2d) || 0),
      rankedLosses2d: Math.max(0, Number(p.rankedLosses2d) || 0),
      rankedWins3d: Math.max(0, Number(p.rankedWins3d) || 0),
      rankedLosses3d: Math.max(0, Number(p.rankedLosses3d) || 0),
      rankedChampionClaimed: Boolean(p.rankedChampionClaimed),
      ownerUnlocked: Boolean(p.ownerUnlocked),
      adminGifted: Boolean(p.adminGifted),
      customVouchers: Math.max(0, Number(p.customVouchers) || 0),
      totalSpins: Math.max(0, Number(p.totalSpins) || 0),
    };
  } catch {
    return { ...DEFAULT_ECONOMY, unlockedFighters: [...STARTER_FIGHTERS] };
  }
}

export function saveEconomyState(next: EconomyState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

const MYTHIC_FIGHTERS: CharacterId[] = [
  'heian_sukuna', 'meguna', 'sukuna', 'gojo',
  'goku', 'naruto', 'luffy', 'ichigo', 'aizen', 'madara', 'broly', 'jinwoo', 'saitama',
];
const LEGENDARY_FIGHTERS: CharacterId[] = [
  'yuta', 'toji', 'kashimo', 'kenjaku', 'hakari', 'mahito',
  'vegeta', 'sasuke', 'itachi', 'frieza', 'zoro', 'deku', 'tanjiro', 'meliodas',
];
const EPIC_FIGHTERS: CharacterId[] = [
  'megumi', 'geto', 'yuki', 'yorozu', 'jogo', 'uraume', 'choso', 'higuruma', 'dagon',
  'bakugo', 'todoroki', 'rengoku', 'killua', 'gon', 'levi', 'shadow', 'asta', 'denji', 'sonic',
];

export function getFighterRarity(id: CharacterId): GachaRarity {
  if (id === 'yuji') return 'common';
  if (id === 'admin' || MYTHIC_FIGHTERS.includes(id)) return 'mythic';
  if (LEGENDARY_FIGHTERS.includes(id)) return 'legendary';
  if (EPIC_FIGHTERS.includes(id)) return 'epic';
  return 'rare';
}

/** Price table for shop fighters — Yuji is the free starter, Heian Sukuna & Meguna are rollable Mythics OR #1 Ranked Exclusive, ADMIN is Owner Exclusive. */
export function getFighterPrice(id: CharacterId): number | 'ranked-exclusive' | 'owner-exclusive' | 0 {
  if (id === 'yuji') return 0;
  if (id === 'admin') return 'owner-exclusive';
  if (id === 'meguna' || id === 'heian_sukuna') return 'ranked-exclusive';
  if (MYTHIC_FIGHTERS.includes(id)) return 750;
  if (LEGENDARY_FIGHTERS.includes(id)) return 500;
  if (EPIC_FIGHTERS.includes(id)) return 350;
  return 220;
}

export function getRankTier(elo: number): RankTier {
  let tier = RANK_TIERS[0];
  for (const t of RANK_TIERS) {
    if (elo >= t.minElo) tier = t;
  }
  return tier;
}

export function getNextRankTier(elo: number): RankTier | null {
  for (const t of RANK_TIERS) {
    if (elo < t.minElo) return t;
  }
  return null;
}

export function isFighterUnlocked(econ: EconomyState, id: CharacterId): boolean {
  if (id === 'yuji') return true;
  if (id === 'admin') return Boolean(econ.ownerUnlocked || econ.adminGifted);
  if (id === 'heian_sukuna' || id === 'meguna') {
    return Boolean(econ.ownerUnlocked || econ.rankedChampionClaimed || econ.unlockedFighters.includes(id));
  }
  return Boolean(econ.ownerUnlocked) || econ.unlockedFighters.includes(id);
}

export function applyGiftedAdmin(econ: EconomyState, bonusCoins = 0): EconomyState {
  const safeBonus = Number.isFinite(bonusCoins) ? Math.max(0, Math.round(bonusCoins)) : 0;
  const next: EconomyState = {
    ...econ,
    adminGifted: true,
    coins: econ.coins + safeBonus,
    unlockedFighters: Array.from(new Set<CharacterId>([...econ.unlockedFighters, 'admin'])),
  };
  saveEconomyState(next);
  return next;
}

export function applyOwnerPrivilege(econ: EconomyState, allFighterIds: CharacterId[]): EconomyState {
  const next: EconomyState = {
    ...econ,
    ownerUnlocked: true,
    rankedChampionClaimed: true,
    coins: Math.max(econ.coins, 99999),
    customVouchers: Math.max(econ.customVouchers, 5),
    rankedElo2d: Math.max(econ.rankedElo2d, OWNER_ELO),
    rankedElo3d: Math.max(econ.rankedElo3d, OWNER_ELO),
    unlockedFighters: Array.from(new Set<CharacterId>([...econ.unlockedFighters, ...allFighterIds, 'meguna', 'heian_sukuna', 'admin'])),
    unlockedCosmetics: Array.from(new Set<string>([...econ.unlockedCosmetics, ...COSMETIC_CATALOG.map((c) => c.id)])),
  };
  saveEconomyState(next);
  return next;
}

export function buyFighter(econ: EconomyState, id: CharacterId): { ok: boolean; next: EconomyState; reason?: string } {
  if (isFighterUnlocked(econ, id)) return { ok: true, next: econ };
  const price = getFighterPrice(id);
  if (price === 'owner-exclusive') {
    return { ok: false, next: econ, reason: 'ADMIN is exclusive to the Game Owner!' };
  }
  if (price === 'ranked-exclusive') {
    return { ok: false, next: econ, reason: 'Reach #1 King of Curses in Ranked 2D or 3D to unlock Heian Era Sukuna!' };
  }
  if (econ.coins < price) {
    return { ok: false, next: econ, reason: `Need ${price - econ.coins} more Coins!` };
  }
  const next: EconomyState = {
    ...econ,
    coins: econ.coins - price,
    unlockedFighters: [...econ.unlockedFighters, id],
  };
  saveEconomyState(next);
  return { ok: true, next };
}

export function applyRankedOutcome(
  econ: EconomyState,
  arena: '2d' | '3d',
  won: boolean,
  streak = 0
): { next: EconomyState; eloDelta: number; coinsEarned: number; unlockedChampionNow: boolean } {
  const curElo = arena === '2d' ? econ.rankedElo2d : econ.rankedElo3d;
  const eloDelta = won
    ? Math.min(185, 110 + Math.min(45, streak * 12) + (curElo >= 1500 ? 15 : 0))
    : -Math.min(curElo, 45);
  const newElo = Math.max(0, curElo + eloDelta);
  const coinsEarned = won ? 180 + Math.min(160, streak * 25) + (arena === '3d' ? 40 : 0) : 55;

  let unlockedChampionNow = false;
  let rankedChampionClaimed = econ.rankedChampionClaimed;
  let customVouchers = econ.customVouchers;
  let bonusCoins = 0;
  const unlockedFighters = [...econ.unlockedFighters];

  if (newElo >= TOP_RANK_ELO && !rankedChampionClaimed) {
    rankedChampionClaimed = true;
    unlockedChampionNow = true;
    bonusCoins = 2500;
    customVouchers += 1;
    if (!unlockedFighters.includes('meguna')) unlockedFighters.push('meguna');
    if (!unlockedFighters.includes('heian_sukuna')) unlockedFighters.push('heian_sukuna');
  }

  const next: EconomyState = {
    ...econ,
    coins: econ.coins + coinsEarned + bonusCoins,
    unlockedFighters,
    rankedChampionClaimed,
    customVouchers,
    rankedElo2d: arena === '2d' ? newElo : econ.rankedElo2d,
    rankedElo3d: arena === '3d' ? newElo : econ.rankedElo3d,
    rankedWins2d: arena === '2d' && won ? econ.rankedWins2d + 1 : econ.rankedWins2d,
    rankedLosses2d: arena === '2d' && !won ? econ.rankedLosses2d + 1 : econ.rankedLosses2d,
    rankedWins3d: arena === '3d' && won ? econ.rankedWins3d + 1 : econ.rankedWins3d,
    rankedLosses3d: arena === '3d' && !won ? econ.rankedLosses3d + 1 : econ.rankedLosses3d,
  };
  saveEconomyState(next);
  return { next, eloDelta, coinsEarned: coinsEarned + bonusCoins, unlockedChampionNow };
}

export function performGachaSpins(
  econ: EconomyState,
  count: 1 | 5,
  allFighterPool: Array<{ id: CharacterId; name: string; color: string; accent: string }>
): { ok: boolean; next: EconomyState; results: GachaPullResult[]; reason?: string } {
  const cost = count === 5 ? SPIN_COST_FIVE : SPIN_COST_SINGLE;
  if (econ.coins < cost) {
    return { ok: false, next: econ, results: [], reason: `Need ${cost - econ.coins} more Coins to spin!` };
  }

  let workingCoins = econ.coins - cost;
  const unlockedFighters = new Set<CharacterId>(econ.unlockedFighters);
  const unlockedCosmetics = new Set<string>(econ.unlockedCosmetics);
  const results: GachaPullResult[] = [];

  // Every non-starter fighter except ADMIN (Owner/Gift exclusive) is rollable by rarity!
  const rollableFighters = allFighterPool.filter((f) => f.id !== 'admin' && f.id !== 'yuji');

  for (let i = 0; i < count; i++) {
    const roll = Math.random();
    let rarity: GachaRarity = 'common';
    if (roll < 0.05) rarity = 'mythic';
    else if (roll < 0.17) rarity = 'legendary';
    else if (roll < 0.40) rarity = 'epic';
    else if (roll < 0.72) rarity = 'rare';
    // Guarantee at least Rare on final pull of 5x multi-spin
    if (count === 5 && i === count - 1 && rarity === 'common') {
      rarity = 'rare';
    }

    const lockedFighters = rollableFighters.filter((f) => !unlockedFighters.has(f.id));
    const wantFighter = lockedFighters.length > 0 && (rarity === 'mythic' || rarity === 'legendary' || Math.random() < 0.58);

    if (wantFighter) {
      const targetTier: GachaRarity = rarity === 'common' ? 'rare' : rarity;
      const tierMatches = lockedFighters.filter((f) => getFighterRarity(f.id) === targetTier);
      const fallbackOrder: GachaRarity[] =
        targetTier === 'mythic'
          ? ['mythic', 'legendary', 'epic', 'rare']
          : targetTier === 'legendary'
            ? ['legendary', 'epic', 'rare', 'mythic']
            : targetTier === 'epic'
              ? ['epic', 'rare', 'legendary']
              : ['rare', 'epic', 'legendary'];
      let pool = tierMatches;
      if (pool.length === 0) {
        for (const r of fallbackOrder) {
          const found = lockedFighters.filter((f) => getFighterRarity(f.id) === r);
          if (found.length > 0) {
            pool = found;
            break;
          }
        }
      }
      const pick = (pool.length > 0 ? pool : lockedFighters)[
        Math.floor(Math.random() * (pool.length > 0 ? pool.length : lockedFighters.length))
      ];
      const pickRarity = getFighterRarity(pick.id);
      unlockedFighters.add(pick.id);
      results.push({
        kind: 'fighter',
        rarity: pickRarity === 'common' ? 'rare' : pickRarity,
        id: pick.id,
        name: pick.name,
        color: pick.color,
        accent: pick.accent,
        subtitle: pickRarity === 'mythic' ? 'MYTHIC SORCERER PULLED!' : 'NEW FIGHTER UNLOCKED!',
        isDuplicate: false,
        refundCoins: 0,
        fighterId: pick.id,
      });
      continue;
    }

    const cosPool = COSMETIC_CATALOG.filter((c) => c.rarity === rarity);
    const cos = (cosPool.length > 0 ? cosPool : COSMETIC_CATALOG)[
      Math.floor(Math.random() * (cosPool.length > 0 ? cosPool.length : COSMETIC_CATALOG.length))
    ];
    const isDup = unlockedCosmetics.has(cos.id);
    const refund = isDup ? RARITY_META[cos.rarity].refund : 0;
    if (isDup) workingCoins += refund;
    else unlockedCosmetics.add(cos.id);

    results.push({
      kind: 'cosmetic',
      rarity: cos.rarity,
      id: cos.id,
      name: cos.name,
      color: cos.color,
      accent: cos.accent,
      subtitle: isDup ? `Duplicate · +${refund} Coins` : cos.description,
      isDuplicate: isDup,
      refundCoins: refund,
      category: cos.category,
    });
  }

  const next: EconomyState = {
    ...econ,
    coins: workingCoins,
    unlockedFighters: Array.from(unlockedFighters),
    unlockedCosmetics: Array.from(unlockedCosmetics),
    totalSpins: econ.totalSpins + count,
  };
  saveEconomyState(next);
  return { ok: true, next, results };
}

export function getCosmeticById(id: string | null | undefined): CosmeticItem | null {
  if (!id) return null;
  return COSMETIC_CATALOG.find((c) => c.id === id) ?? null;
}

export const RANKED_BOT_LEADERBOARD = [
  { name: 'SukunaSovereign', elo: 1960, fighter: 'sukuna', title: '#1 Contender' },
  { name: 'LimitlessZ', elo: 1780, fighter: 'gojo', title: 'Honored One' },
  { name: 'TenShadowsK', elo: 1560, fighter: 'megumi', title: 'Honored One' },
  { name: 'BlackFlashKid', elo: 1320, fighter: 'yuji', title: 'Special Grade' },
  { name: 'SaiyanOverdrive', elo: 1120, fighter: 'goku', title: 'Special Grade' },
  { name: 'UchihaFlash', elo: 890, fighter: 'itachi', title: 'Grade 1' },
  { name: 'CrimsonBlade', elo: 640, fighter: 'ichigo', title: 'Grade 2' },
  { name: 'ShibuyaRookie', elo: 320, fighter: 'yuta', title: 'Grade 3' },
];
