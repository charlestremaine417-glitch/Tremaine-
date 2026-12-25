import { AIDifficulty, CharacterId } from './types';

export interface BossRushStage {
  wave: number;
  opponent: CharacterId;
  title: string;
  difficulty: AIDifficulty;
  accent: string;
}

export const BOSS_RUSH_LADDER: BossRushStage[] = [
  { wave: 1, opponent: 'yuji', title: 'Grade 1 Challenger', difficulty: 'casual', accent: '#f43f5e' },
  { wave: 2, opponent: 'megumi', title: 'Ten Shadows Prodigy', difficulty: 'casual', accent: '#38bdf8' },
  { wave: 3, opponent: 'toji', title: 'Sorcerer Killer', difficulty: 'sorcerer', accent: '#a855f7' },
  { wave: 4, opponent: 'yuta', title: 'Queen of Curses', difficulty: 'sorcerer', accent: '#ec4899' },
  { wave: 5, opponent: 'kashimo', title: 'God of Lightning', difficulty: 'special-grade', accent: '#22d3ee' },
  { wave: 6, opponent: 'madara', title: 'Ghost of the Uchiha', difficulty: 'special-grade', accent: '#ef4444' },
  { wave: 7, opponent: 'gojo', title: 'The Honored One', difficulty: 'extreme', accent: '#38bdf8' },
  { wave: 8, opponent: 'sukuna', title: 'King of Curses', difficulty: 'extreme', accent: '#dc2626' },
];

export interface FighterTitleDef {
  id: string;
  label: string;
  color: string;
  requirement: string;
  unlocked: (stats: PlayerProgressStats) => boolean;
}

export interface PlayerProgressStats {
  bestCombo: number;
  winsCount: number;
  winStreak: number;
  bestStreak: number;
  bossRushBestWave: number;
  bossRushClears: number;
  activeTitleId?: string;
  rankedChampionUnlocked?: boolean;
  ownerAdmin?: boolean;
  giftedAdmin?: boolean;
}

export const DEFAULT_PROGRESS_STATS: PlayerProgressStats = {
  bestCombo: 0,
  winsCount: 0,
  winStreak: 0,
  bestStreak: 0,
  bossRushBestWave: 0,
  bossRushClears: 0,
  activeTitleId: 'rookie',
};

export const FIGHTER_TITLES: FighterTitleDef[] = [
  {
    id: 'rookie',
    label: 'Grade 4 Rookie',
    color: '#94a3b8',
    requirement: 'Unlocked by default',
    unlocked: () => true,
  },
  {
    id: 'survivor',
    label: 'Shibuya Survivor',
    color: '#38bdf8',
    requirement: 'Win 3 matches',
    unlocked: (s) => s.winsCount >= 3,
  },
  {
    id: 'combo-fiend',
    label: 'Combo Fiend',
    color: '#facc15',
    requirement: 'Land a 15+ hit combo',
    unlocked: (s) => s.bestCombo >= 15,
  },
  {
    id: 'streak-hunter',
    label: 'Streak Hunter',
    color: '#fb923c',
    requirement: 'Reach a 3-win streak',
    unlocked: (s) => s.bestStreak >= 3,
  },
  {
    id: 'grade-1',
    label: 'Grade 1 Sorcerer',
    color: '#22c55e',
    requirement: 'Win 10 matches',
    unlocked: (s) => s.winsCount >= 10,
  },
  {
    id: 'rush-challenger',
    label: 'Gauntlet Runner',
    color: '#c084fc',
    requirement: 'Reach Boss Rush Wave 4',
    unlocked: (s) => s.bossRushBestWave >= 4,
  },
  {
    id: 'black-flash',
    label: 'Black Flash Master',
    color: '#f43f5e',
    requirement: 'Land a 30+ hit combo',
    unlocked: (s) => s.bestCombo >= 30,
  },
  {
    id: 'special-grade',
    label: 'Special Grade',
    color: '#f59e0b',
    requirement: 'Win 25 matches',
    unlocked: (s) => s.winsCount >= 25,
  },
  {
    id: 'honored-one',
    label: 'The Honored One',
    color: '#06b6d4',
    requirement: 'Clear all 8 Boss Rush waves',
    unlocked: (s) => s.bossRushClears >= 1,
  },
  {
    id: 'king-of-curses',
    label: 'King of Curses',
    color: '#ef4444',
    requirement: 'Clear Boss Rush & win 50 matches',
    unlocked: (s) => s.bossRushClears >= 1 && s.winsCount >= 50,
  },
  {
    id: 'ranked-champion',
    label: '#1 King of Curses (Ranked)',
    color: '#f43f5e',
    requirement: 'Reach #1 Top Rank (2000 ELO) in Ranked 2D or 3D',
    unlocked: (s) => Boolean(s.rankedChampionUnlocked),
  },
  {
    id: 'owner-admin',
    label: 'GAME OWNER · ADMIN',
    color: '#facc15',
    requirement: 'Exclusive to the creator of Shibuya Shenanigans',
    unlocked: (s) => Boolean(s.ownerAdmin),
  },
  {
    id: 'gifted-admin',
    label: 'ADMIN · GIFTED',
    color: '#fb923c',
    requirement: 'Gifted the ADMIN fighter by the Game Owner',
    unlocked: (s) => Boolean(s.giftedAdmin || s.ownerAdmin),
  },
];

export function getUnlockedTitles(stats: PlayerProgressStats): FighterTitleDef[] {
  return FIGHTER_TITLES.filter((t) => t.unlocked(stats));
}

export function getActiveTitle(stats: PlayerProgressStats): FighterTitleDef {
  const unlocked = getUnlockedTitles(stats);
  const picked = stats.activeTitleId ? unlocked.find((t) => t.id === stats.activeTitleId) : undefined;
  return picked ?? unlocked[unlocked.length - 1] ?? FIGHTER_TITLES[0];
}
