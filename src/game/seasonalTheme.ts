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
