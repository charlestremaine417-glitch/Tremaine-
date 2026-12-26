export type MiniGameId =
  | 'shubua_shooting'
  | 'bey_reyvles'
  | 'blue_lock'
  | 'blackflash'
  | 'slash'
  | 'reaction'
  | 'handsign'
  | 'kiblitz'
  | 'dodge'
  | 'flight'
  | 'clash'
  | 'clash3d'
  | 'rhythm';

export interface MiniGameScores {
  shubuaBestPoints: number;
  shubuaBestAnkles: number;
  beyBestWins: number;
  beyBestClashes: number;
  blueLockBestGoals: number;
  blueLockBestWins: number;
  blackflashBestScore: number;
  blackflashBestStreak: number;
  slashBestScore: number;
  slashBestCombo: number;
  reactionBestMs: number;
  reactionBestRival: number;
  handsignBestRound: number;
  kiblitzBestScore: number;
  kiblitzBestAccuracy: number;
  dodgeBestSec: number;
  flightBestScore: number;
  clashBestRival: number;
  clashBestDiff: string;
  clash3dBestRival: number;
  clash3dBestDiff: string;
  rhythmBestScore: number;
}

const STORAGE_KEY = 'shibuya_minigames_scores_v1';

const DEFAULT_SCORES: MiniGameScores = {
  shubuaBestPoints: 0,
  shubuaBestAnkles: 0,
  beyBestWins: 0,
  beyBestClashes: 0,
  blueLockBestGoals: 0,
  blueLockBestWins: 0,
  blackflashBestScore: 0,
  blackflashBestStreak: 0,
  slashBestScore: 0,
  slashBestCombo: 0,
  reactionBestMs: 0,
  reactionBestRival: 0,
  handsignBestRound: 0,
  kiblitzBestScore: 0,
  kiblitzBestAccuracy: 0,
  dodgeBestSec: 0,
  flightBestScore: 0,
  clashBestRival: 0,
  clashBestDiff: '',
  clash3dBestRival: 0,
  clash3dBestDiff: '',
  rhythmBestScore: 0,
};

export function loadMiniGameScores(): MiniGameScores {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SCORES };
    const parsed = JSON.parse(raw) as Partial<MiniGameScores>;
    return {
      shubuaBestPoints: Number(parsed.shubuaBestPoints) || 0,
      shubuaBestAnkles: Number(parsed.shubuaBestAnkles) || 0,
      beyBestWins: Number(parsed.beyBestWins) || 0,
      beyBestClashes: Number(parsed.beyBestClashes) || 0,
      blueLockBestGoals: Number(parsed.blueLockBestGoals) || 0,
      blueLockBestWins: Number(parsed.blueLockBestWins) || 0,
      blackflashBestScore: Number(parsed.blackflashBestScore) || 0,
      blackflashBestStreak: Number(parsed.blackflashBestStreak) || 0,
      slashBestScore: Number(parsed.slashBestScore) || 0,
      slashBestCombo: Number(parsed.slashBestCombo) || 0,
      reactionBestMs: Number(parsed.reactionBestMs) || 0,
      reactionBestRival: Number(parsed.reactionBestRival) || 0,
      handsignBestRound: Number(parsed.handsignBestRound) || 0,
      kiblitzBestScore: Number(parsed.kiblitzBestScore) || 0,
      kiblitzBestAccuracy: Number(parsed.kiblitzBestAccuracy) || 0,
      dodgeBestSec: Number(parsed.dodgeBestSec) || 0,
      flightBestScore: Number(parsed.flightBestScore) || 0,
      clashBestRival: Number(parsed.clashBestRival) || 0,
      clashBestDiff: typeof parsed.clashBestDiff === 'string' ? parsed.clashBestDiff : '',
      clash3dBestRival: Number(parsed.clash3dBestRival) || 0,
      clash3dBestDiff: typeof parsed.clash3dBestDiff === 'string' ? parsed.clash3dBestDiff : '',
      rhythmBestScore: Number(parsed.rhythmBestScore) || 0,
    };
  } catch {
    return { ...DEFAULT_SCORES };
  }
}

export function saveMiniGameScores(patch: Partial<MiniGameScores>): MiniGameScores {
  const current = loadMiniGameScores();
  const next: MiniGameScores = { ...current, ...patch };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}
