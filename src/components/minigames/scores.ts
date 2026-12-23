export type MiniGameId = 'blackflash' | 'slash' | 'reaction' | 'handsign' | 'kiblitz';

export interface MiniGameScores {
  blackflashBestScore: number;
  blackflashBestStreak: number;
  slashBestScore: number;
  slashBestCombo: number;
  reactionBestMs: number;
  reactionBestRival: number;
  handsignBestRound: number;
  kiblitzBestScore: number;
  kiblitzBestAccuracy: number;
}

const STORAGE_KEY = 'shibuya_minigames_scores_v1';

const DEFAULT_SCORES: MiniGameScores = {
  blackflashBestScore: 0,
  blackflashBestStreak: 0,
  slashBestScore: 0,
  slashBestCombo: 0,
  reactionBestMs: 0,
  reactionBestRival: 0,
  handsignBestRound: 0,
  kiblitzBestScore: 0,
  kiblitzBestAccuracy: 0,
};

export function loadMiniGameScores(): MiniGameScores {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SCORES };
    const parsed = JSON.parse(raw) as Partial<MiniGameScores>;
    return {
      blackflashBestScore: Number(parsed.blackflashBestScore) || 0,
      blackflashBestStreak: Number(parsed.blackflashBestStreak) || 0,
      slashBestScore: Number(parsed.slashBestScore) || 0,
      slashBestCombo: Number(parsed.slashBestCombo) || 0,
      reactionBestMs: Number(parsed.reactionBestMs) || 0,
      reactionBestRival: Number(parsed.reactionBestRival) || 0,
      handsignBestRound: Number(parsed.handsignBestRound) || 0,
      kiblitzBestScore: Number(parsed.kiblitzBestScore) || 0,
      kiblitzBestAccuracy: Number(parsed.kiblitzBestAccuracy) || 0,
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
