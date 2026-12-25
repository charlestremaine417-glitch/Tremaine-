export type ClashDifficultyId = 'easy' | 'normal' | 'hard' | 'special-grade' | 'calamity';

export interface ClashDifficulty {
  id: ClashDifficultyId;
  label: string;
  short: string;
  enemyMult: number;
  playerPush: number;
  burstGain: number;
  burstPush: number;
  surgeInterval: number;
  surgePower: number;
  overdriveMult: number;
  color: string;
}

export const CLASH_DIFFICULTIES: ClashDifficulty[] = [
  {
    id: 'easy',
    label: 'Easy',
    short: 'EASY',
    enemyMult: 1.05,
    playerPush: 3.4,
    burstGain: 8,
    burstPush: 13,
    surgeInterval: 5.5,
    surgePower: 6,
    overdriveMult: 1.18,
    color: '#22c55e',
  },
  {
    id: 'normal',
    label: 'Normal',
    short: 'NORMAL',
    enemyMult: 1.55,
    playerPush: 2.7,
    burstGain: 6.5,
    burstPush: 14,
    surgeInterval: 4.0,
    surgePower: 10,
    overdriveMult: 1.32,
    color: '#38bdf8',
  },
  {
    id: 'hard',
    label: 'Hard',
    short: 'HARD',
    enemyMult: 2.05,
    playerPush: 2.25,
    burstGain: 5.4,
    burstPush: 15,
    surgeInterval: 3.1,
    surgePower: 13,
    overdriveMult: 1.38,
    color: '#f97316',
  },
  {
    id: 'special-grade',
    label: 'Special Grade',
    short: 'SPECIAL',
    enemyMult: 2.55,
    playerPush: 1.9,
    burstGain: 4.6,
    burstPush: 16,
    surgeInterval: 2.5,
    surgePower: 16,
    overdriveMult: 1.44,
    color: '#ef4444',
  },
  {
    id: 'calamity',
    label: 'King of Curses',
    short: 'KING',
    enemyMult: 3.05,
    playerPush: 1.65,
    burstGain: 4.0,
    burstPush: 17,
    surgeInterval: 2.0,
    surgePower: 18,
    overdriveMult: 1.5,
    color: '#d946ef',
  },
];

export interface ClashFighter {
  id: string;
  name: string;
  domainName: string;
  color: string;
  accent: string;
  power: number;
  series: 'JJK' | 'Crossover';
}

/** 24 selectable fighters for both 2D & 3D Domain Clash (use as player or rival!) */
export const CLASH_FIGHTERS: ClashFighter[] = [
  { id: 'yuji', name: 'Yuji', domainName: 'Memory Station', color: '#f97316', accent: '#ef4444', power: 0.24, series: 'JJK' },
  { id: 'megumi', name: 'Megumi', domainName: 'Chimera Shadow Garden', color: '#3b82f6', accent: '#0f172a', power: 0.26, series: 'JJK' },
  { id: 'mahito', name: 'Mahito', domainName: 'Self-Embodiment of Perfection', color: '#a855f7', accent: '#6366f1', power: 0.27, series: 'JJK' },
  { id: 'dagon', name: 'Dagon', domainName: 'Horizon of Captivating Skandha', color: '#06b6d4', accent: '#fb923c', power: 0.28, series: 'JJK' },
  { id: 'choso', name: 'Choso', domainName: 'Crimson Blood Sanctum', color: '#dc2626', accent: '#7f1d1d', power: 0.28, series: 'JJK' },
  { id: 'jogo', name: 'Jogo', domainName: 'Coffin of the Iron Mountain', color: '#f97316', accent: '#facc15', power: 0.31, series: 'JJK' },
  { id: 'higuruma', name: 'Higuruma', domainName: 'Deadly Sentencing', color: '#eab308', accent: '#cbd5e1', power: 0.32, series: 'JJK' },
  { id: 'naoya', name: 'Naoya', domainName: 'Time Cell Moon Palace', color: '#fbbf24', accent: '#f8fafc', power: 0.33, series: 'JJK' },
  { id: 'hakari', name: 'Hakari', domainName: 'Idle Death Gamble', color: '#10b981', accent: '#fde047', power: 0.34, series: 'JJK' },
  { id: 'toji', name: 'Toji', domainName: 'Zero-CE Sanctuary', color: '#64748b', accent: '#a855f7', power: 0.34, series: 'JJK' },
  { id: 'kashimo', name: 'Kashimo', domainName: 'Mythical Beast Amber', color: '#22d3ee', accent: '#facc15', power: 0.35, series: 'JJK' },
  { id: 'yuta', name: 'Yuta', domainName: 'Authentic Mutual Love', color: '#ec4899', accent: '#e2e8f0', power: 0.37, series: 'JJK' },
  { id: 'kenjaku', name: 'Kenjaku', domainName: 'Womb Profusion', color: '#9333ea', accent: '#dc2626', power: 0.38, series: 'JJK' },
  { id: 'gojo', name: 'Gojo', domainName: 'Unlimited Void', color: '#38bdf8', accent: '#c084fc', power: 0.42, series: 'JJK' },
  { id: 'sukuna', name: 'Sukuna', domainName: 'Malevolent Shrine', color: '#ef4444', accent: '#7f1d1d', power: 0.44, series: 'JJK' },
  { id: 'denji', name: 'Denji', domainName: 'Chainsaw Slaughterhouse', color: '#f97316', accent: '#dc2626', power: 0.34, series: 'Crossover' },
  { id: 'naruto', name: 'Naruto', domainName: 'Kurama Nine-Tails Seal', color: '#fb923c', accent: '#facc15', power: 0.38, series: 'Crossover' },
  { id: 'ichigo', name: 'Ichigo', domainName: 'Inner World of Zangetsu', color: '#14b8a6', accent: '#ef4444', power: 0.39, series: 'Crossover' },
  { id: 'meliodas', name: 'Meliodas', domainName: 'Purgatory Assault Realm', color: '#8b5cf6', accent: '#090b10', power: 0.39, series: 'Crossover' },
  { id: 'itachi', name: 'Itachi', domainName: 'Tsukuyomi Crimson Moon', color: '#dc2626', accent: '#e2e8f0', power: 0.40, series: 'Crossover' },
  { id: 'jinwoo', name: 'Jin-Woo', domainName: "Monarch's Domain", color: '#6366f1', accent: '#38bdf8', power: 0.42, series: 'Crossover' },
  { id: 'madara', name: 'Madara', domainName: 'Infinite Tsukuyomi', color: '#e11d48', accent: '#a855f7', power: 0.43, series: 'Crossover' },
  { id: 'aizen', name: 'Aizen', domainName: 'Kyoka Suigetsu Shatter', color: '#c084fc', accent: '#f8fafc', power: 0.44, series: 'Crossover' },
  { id: 'broly', name: 'Broly', domainName: 'Legendary Omega Storm', color: '#22c55e', accent: '#facc15', power: 0.46, series: 'Crossover' },
  { id: 'goku', name: 'UI Goku', domainName: 'Autonomous Silver Void', color: '#e0f2fe', accent: '#38bdf8', power: 0.48, series: 'Crossover' },
];
