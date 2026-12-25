const CHRISTMAS_START_MS = new Date('2026-12-24T00:00:00-08:00').getTime();
const CHRISTMAS_END_MS = new Date('2027-01-02T00:00:00-08:00').getTime();

const GIFT_STORAGE_KEY = 'shibuya_xmas_gift_v1';
const THEME_PREF_KEY = 'shibuya_xmas_theme_pref_v1';

export const HOLIDAY_DAILY_GIFT_COINS = 200;

export function isChristmasWeekActive(now: Date = new Date()): boolean {
  const t = now.getTime();
  return t >= CHRISTMAS_START_MS && t < CHRISTMAS_END_MS;
}

export function getChristmasCountdownLabel(now: Date = new Date()): string {
  const diffMs = Math.max(0, CHRISTMAS_END_MS - now.getTime());
  const totalHours = Math.ceil(diffMs / (1000 * 60 * 60));
  if (totalHours <= 1) return 'Ends within 1 hour';
  if (totalHours < 24) return `${totalHours} hours left`;
  const days = Math.ceil(totalHours / 24);
  return days === 1 ? '1 day left' : `${days} days left`;
}

function getTodayKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isHolidayGiftClaimedToday(now: Date = new Date()): boolean {
  try {
    return localStorage.getItem(GIFT_STORAGE_KEY) === getTodayKey(now);
  } catch {
    return false;
  }
}

export function markHolidayGiftClaimedToday(now: Date = new Date()): void {
  try {
    localStorage.setItem(GIFT_STORAGE_KEY, getTodayKey(now));
  } catch {
    // ignore storage errors
  }
}

export function loadHolidayThemeEnabled(): boolean {
  try {
    const saved = localStorage.getItem(THEME_PREF_KEY);
    if (saved === 'off') return false;
    if (saved === 'on') return true;
  } catch {
    // ignore storage errors
  }
  return isChristmasWeekActive();
}

export function saveHolidayThemeEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(THEME_PREF_KEY, enabled ? 'on' : 'off');
  } catch {
    // ignore storage errors
  }
}

export interface AdventDayReward {
  day: number;
  dateKey: string;
  dateLabel: string;
  title: string;
  subtitle: string;
  coins: number;
  cosmeticId?: string;
  cosmeticName?: string;
  fighterId?: string;
  fighterName?: string;
  duplicateFighterCoins?: number;
  customVouchers?: number;
  accent: string;
  isGrandFinale?: boolean;
}

const ADVENT_STORAGE_KEY = 'shibuya_advent_claimed_v1';

export const ADVENT_DAYS: AdventDayReward[] = [
  {
    day: 1,
    dateKey: '2026-12-25',
    dateLabel: 'Dec 25',
    title: 'Christmas Kickoff',
    subtitle: '350 Coins + Sakura Gale Aura',
    coins: 350,
    cosmeticId: 'aura-sakura-gale',
    cosmeticName: 'Sakura Gale Aura',
    accent: '#f472b6',
  },
  {
    day: 2,
    dateKey: '2026-12-26',
    dateLabel: 'Dec 26',
    title: 'Glacial Barrier',
    subtitle: '250 Coins + Frostbite Domain',
    coins: 250,
    cosmeticId: 'dom-frostbite',
    cosmeticName: 'Frostbite Cyan Domain',
    accent: '#06b6d4',
  },
  {
    day: 3,
    dateKey: '2026-12-27',
    dateLabel: 'Dec 27',
    title: 'Ten Shadows Gift',
    subtitle: 'Unlock Megumi (or +350 Coins)',
    coins: 150,
    fighterId: 'megumi',
    fighterName: 'Megumi',
    duplicateFighterCoins: 350,
    accent: '#38bdf8',
  },
  {
    day: 4,
    dateKey: '2026-12-28',
    dateLabel: 'Dec 28',
    title: 'Winter Ink Edition',
    subtitle: '400 Coins + Manga Monochrome Skin',
    coins: 400,
    cosmeticId: 'skin-manga-ink',
    cosmeticName: 'Manga Monochrome Skin',
    accent: '#e2e8f0',
  },
  {
    day: 5,
    dateKey: '2026-12-29',
    dateLabel: 'Dec 29',
    title: 'Limitless Swagger',
    subtitle: '450 Coins + Hollow Smirk Pose',
    coins: 450,
    cosmeticId: 'pose-hollow-smirk',
    cosmeticName: 'Hollow Smirk Pose',
    accent: '#a855f7',
  },
  {
    day: 6,
    dateKey: '2026-12-30',
    dateLabel: 'Dec 30',
    title: 'Special Grade Drop',
    subtitle: 'Unlock Yuta (or +500 Coins)',
    coins: 200,
    fighterId: 'yuta',
    fighterName: 'Yuta',
    duplicateFighterCoins: 500,
    accent: '#ec4899',
  },
  {
    day: 7,
    dateKey: '2026-12-31',
    dateLabel: 'Dec 31',
    title: "New Year's Eve Blaze",
    subtitle: '600 Coins + Solar Flare Domain',
    coins: 600,
    cosmeticId: 'dom-solar-flare',
    cosmeticName: 'Solar Flare Domain',
    accent: '#f97316',
  },
  {
    day: 8,
    dateKey: '2027-01-01',
    dateLabel: 'Jan 1',
    title: 'Grand Finale Bundle',
    subtitle: '1,000 Coins + Golden Super Aura + Custom Voucher',
    coins: 1000,
    cosmeticId: 'aura-golden-saiyan',
    cosmeticName: 'Golden Super Aura',
    customVouchers: 1,
    accent: '#facc15',
    isGrandFinale: true,
  },
];

export function isAdventDayUnlocked(reward: AdventDayReward, now: Date = new Date()): boolean {
  return getTodayKey(now) >= reward.dateKey;
}

export function loadClaimedAdventDays(): number[] {
  try {
    const raw = localStorage.getItem(ADVENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n): n is number => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export function markAdventDayClaimed(day: number): number[] {
  const current = new Set(loadClaimedAdventDays());
  current.add(day);
  const next = Array.from(current).sort((a, b) => a - b);
  try {
    localStorage.setItem(ADVENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function getUnclaimedAdventCount(claimedDays: number[], now: Date = new Date()): number {
  const claimedSet = new Set(claimedDays);
  return ADVENT_DAYS.filter((d) => isAdventDayUnlocked(d, now) && !claimedSet.has(d.day)).length;
}

