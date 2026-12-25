import { CharacterId } from './types';
import { CROSSOVER_AURA_PROFILES } from './crossoverCharacters';

export type AuraArchetype =
  | 'infinity-void'
  | 'malevolent-shrine'
  | 'ten-shadows'
  | 'black-flash'
  | 'emerald-fever'
  | 'soul-stitches'
  | 'blood-convergence'
  | 'boogie-thunder'
  | 'projection-frames'
  | 'ratio-gold'
  | 'reactor-steam'
  | 'rika-miasma'
  | 'court-scales'
  | 'blossom-petals'
  | 'granite-plasma'
  | 'crow-feathers'
  | 'miracle-stars'
  | 'manga-ink'
  | 'insect-chitin'
  | 'heavenly-wind'
  | 'sky-warp'
  | 'swarm-void'
  | 'speech-sigil'
  | 'disaster-magma'
  | 'uzumaki-spiral'
  | 'amber-lightning'
  | 'straw-resonance'
  | 'soul-blade-green'
  | 'ocean-tide'
  | 'frost-moon'
  | 'comedy-stars'
  | 'star-mass'
  | 'curse-vortex'
  | 'liquid-chrome'
  | 'simple-domain';

export type CombatStyleGroup =
  | 'gojo'
  | 'sukuna'
  | 'megumi'
  | 'yuji'
  | 'brawler-heavy'
  | 'blade-swift'
  | 'blade-heavy'
  | 'martial-kick'
  | 'caster-float'
  | 'spear-staff'
  | 'swarm-feral';

export interface FighterAuraProfile {
  archetype: AuraArchetype;
  primary: string;
  secondary: string;
  core: string;
  particleShape: 'orb' | 'slash' | 'spark' | 'shard' | 'ring' | 'petal';
  riseSpeed: number;
  orbitSpeed: number;
  idleIntensity: number;
  style: CombatStyleGroup;
}

export const FIGHTER_AURA_PROFILES: Record<CharacterId, FighterAuraProfile> = {
  gojo: {
    archetype: 'infinity-void',
    primary: '#38BDF8',
    secondary: '#C084FC',
    core: '#E0F2FE',
    particleShape: 'ring',
    riseSpeed: 0.45,
    orbitSpeed: 1.9,
    idleIntensity: 0.65,
    style: 'gojo',
  },
  sukuna: {
    archetype: 'malevolent-shrine',
    primary: '#EF4444',
    secondary: '#09090B',
    core: '#FECACA',
    particleShape: 'slash',
    riseSpeed: 0.85,
    orbitSpeed: 3.1,
    idleIntensity: 0.72,
    style: 'sukuna',
  },
  megumi: {
    archetype: 'ten-shadows',
    primary: '#0EA5E9',
    secondary: '#090D16',
    core: '#BAE6FD',
    particleShape: 'shard',
    riseSpeed: 0.62,
    orbitSpeed: 1.55,
    idleIntensity: 0.62,
    style: 'megumi',
  },
  yuji: {
    archetype: 'black-flash',
    primary: '#F43F5E',
    secondary: '#09090B',
    core: '#FFE4E6',
    particleShape: 'spark',
    riseSpeed: 1.25,
    orbitSpeed: 3.8,
    idleIntensity: 0.64,
    style: 'yuji',
  },
  hakari: {
    archetype: 'emerald-fever',
    primary: '#10B981',
    secondary: '#FDE047',
    core: '#D1FAE5',
    particleShape: 'spark',
    riseSpeed: 1.1,
    orbitSpeed: 3.0,
    idleIntensity: 0.56,
    style: 'martial-kick',
  },
  mahito: {
    archetype: 'soul-stitches',
    primary: '#818CF8',
    secondary: '#E879F9',
    core: '#E0E7FF',
    particleShape: 'shard',
    riseSpeed: 0.75,
    orbitSpeed: 2.3,
    idleIntensity: 0.56,
    style: 'swarm-feral',
  },
  choso: {
    archetype: 'blood-convergence',
    primary: '#DC2626',
    secondary: '#7F1D1D',
    core: '#FCA5A5',
    particleShape: 'orb',
    riseSpeed: 0.6,
    orbitSpeed: 2.7,
    idleIntensity: 0.54,
    style: 'caster-float',
  },
  todo: {
    archetype: 'boogie-thunder',
    primary: '#38BDF8',
    secondary: '#FBBF24',
    core: '#E0F2FE',
    particleShape: 'spark',
    riseSpeed: 0.95,
    orbitSpeed: 2.5,
    idleIntensity: 0.52,
    style: 'brawler-heavy',
  },
  naoya: {
    archetype: 'projection-frames',
    primary: '#F59E0B',
    secondary: '#38BDF8',
    core: '#FEF08A',
    particleShape: 'shard',
    riseSpeed: 0.4,
    orbitSpeed: 4.8,
    idleIntensity: 0.55,
    style: 'martial-kick',
  },
  nanami: {
    archetype: 'ratio-gold',
    primary: '#FBBF24',
    secondary: '#1E293B',
    core: '#FEF08A',
    particleShape: 'slash',
    riseSpeed: 0.38,
    orbitSpeed: 1.65,
    idleIntensity: 0.48,
    style: 'blade-heavy',
  },
  mechamaru: {
    archetype: 'reactor-steam',
    primary: '#38BDF8',
    secondary: '#94A3B8',
    core: '#FFFFFF',
    particleShape: 'orb',
    riseSpeed: 1.05,
    orbitSpeed: 2.0,
    idleIntensity: 0.5,
    style: 'brawler-heavy',
  },
  yuta: {
    archetype: 'rika-miasma',
    primary: '#EC4899',
    secondary: '#3B0764',
    core: '#FBCFE8',
    particleShape: 'slash',
    riseSpeed: 0.72,
    orbitSpeed: 2.1,
    idleIntensity: 0.62,
    style: 'blade-swift',
  },
  higuruma: {
    archetype: 'court-scales',
    primary: '#F59E0B',
    secondary: '#0F172A',
    core: '#FEF3C7',
    particleShape: 'ring',
    riseSpeed: 0.35,
    orbitSpeed: 1.4,
    idleIntensity: 0.48,
    style: 'blade-heavy',
  },
  hanami: {
    archetype: 'blossom-petals',
    primary: '#4ADE80',
    secondary: '#F472B6',
    core: '#DCFCE7',
    particleShape: 'petal',
    riseSpeed: 0.55,
    orbitSpeed: 1.35,
    idleIntensity: 0.48,
    style: 'brawler-heavy',
  },
  ryu: {
    archetype: 'granite-plasma',
    primary: '#0EA5E9',
    secondary: '#FDE047',
    core: '#FFFFFF',
    particleShape: 'orb',
    riseSpeed: 0.9,
    orbitSpeed: 2.6,
    idleIntensity: 0.54,
    style: 'brawler-heavy',
  },
  meimei: {
    archetype: 'crow-feathers',
    primary: '#94A3B8',
    secondary: '#FBBF24',
    core: '#F8FAFC',
    particleShape: 'petal',
    riseSpeed: 0.72,
    orbitSpeed: 2.4,
    idleIntensity: 0.46,
    style: 'blade-heavy',
  },
  haruta: {
    archetype: 'miracle-stars',
    primary: '#E879F9',
    secondary: '#FDE047',
    core: '#FAE8FF',
    particleShape: 'spark',
    riseSpeed: 0.9,
    orbitSpeed: 3.1,
    idleIntensity: 0.46,
    style: 'blade-swift',
  },
  charles: {
    archetype: 'manga-ink',
    primary: '#F97316',
    secondary: '#09090B',
    core: '#FFEDD5',
    particleShape: 'slash',
    riseSpeed: 0.65,
    orbitSpeed: 2.4,
    idleIntensity: 0.48,
    style: 'spear-staff',
  },
  locust: {
    archetype: 'insect-chitin',
    primary: '#4ADE80',
    secondary: '#14532D',
    core: '#DCFCE7',
    particleShape: 'shard',
    riseSpeed: 1.2,
    orbitSpeed: 3.4,
    idleIntensity: 0.48,
    style: 'swarm-feral',
  },
  toji: {
    archetype: 'heavenly-wind',
    primary: '#A855F7',
    secondary: '#0F172A',
    core: '#F3E8FF',
    particleShape: 'slash',
    riseSpeed: 0.85,
    orbitSpeed: 3.6,
    idleIntensity: 0.58,
    style: 'blade-swift',
  },
  uro: {
    archetype: 'sky-warp',
    primary: '#38BDF8',
    secondary: '#E0F2FE',
    core: '#FFFFFF',
    particleShape: 'ring',
    riseSpeed: 0.45,
    orbitSpeed: 1.75,
    idleIntensity: 0.52,
    style: 'caster-float',
  },
  kuro: {
    archetype: 'swarm-void',
    primary: '#A3E635',
    secondary: '#18181B',
    core: '#ECFCCB',
    particleShape: 'shard',
    riseSpeed: 1.0,
    orbitSpeed: 3.9,
    idleIntensity: 0.5,
    style: 'swarm-feral',
  },
  inumaki: {
    archetype: 'speech-sigil',
    primary: '#A855F7',
    secondary: '#E9D5FF',
    core: '#FFFFFF',
    particleShape: 'ring',
    riseSpeed: 0.52,
    orbitSpeed: 1.85,
    idleIntensity: 0.48,
    style: 'caster-float',
  },
  jogo: {
    archetype: 'disaster-magma',
    primary: '#F97316',
    secondary: '#DC2626',
    core: '#FEF08A',
    particleShape: 'spark',
    riseSpeed: 1.35,
    orbitSpeed: 2.8,
    idleIntensity: 0.62,
    style: 'caster-float',
  },
  kenjaku: {
    archetype: 'uzumaki-spiral',
    primary: '#9333EA',
    secondary: '#F59E0B',
    core: '#F3E8FF',
    particleShape: 'ring',
    riseSpeed: 0.58,
    orbitSpeed: 2.45,
    idleIntensity: 0.56,
    style: 'caster-float',
  },
  kashimo: {
    archetype: 'amber-lightning',
    primary: '#22D3EE',
    secondary: '#C084FC',
    core: '#FFFFFF',
    particleShape: 'spark',
    riseSpeed: 1.45,
    orbitSpeed: 4.5,
    idleIntensity: 0.65,
    style: 'spear-staff',
  },
  nobara: {
    archetype: 'straw-resonance',
    primary: '#FB7185',
    secondary: '#D97706',
    core: '#FFE4E6',
    particleShape: 'shard',
    riseSpeed: 0.7,
    orbitSpeed: 2.2,
    idleIntensity: 0.48,
    style: 'blade-swift',
  },
  maki: {
    archetype: 'soul-blade-green',
    primary: '#10B981',
    secondary: '#064E3B',
    core: '#D1FAE5',
    particleShape: 'slash',
    riseSpeed: 0.92,
    orbitSpeed: 3.4,
    idleIntensity: 0.58,
    style: 'blade-swift',
  },
  dagon: {
    archetype: 'ocean-tide',
    primary: '#06B6D4',
    secondary: '#0C4A6E',
    core: '#CFFAFE',
    particleShape: 'orb',
    riseSpeed: 0.6,
    orbitSpeed: 1.7,
    idleIntensity: 0.54,
    style: 'caster-float',
  },
  uraume: {
    archetype: 'frost-moon',
    primary: '#7DD3FC',
    secondary: '#FFFFFF',
    core: '#F0F9FF',
    particleShape: 'petal',
    riseSpeed: 0.42,
    orbitSpeed: 1.5,
    idleIntensity: 0.56,
    style: 'caster-float',
  },
  takaba: {
    archetype: 'comedy-stars',
    primary: '#FACC15',
    secondary: '#EC4899',
    core: '#FFFFFF',
    particleShape: 'spark',
    riseSpeed: 1.05,
    orbitSpeed: 3.3,
    idleIntensity: 0.52,
    style: 'martial-kick',
  },
  yuki: {
    archetype: 'star-mass',
    primary: '#EC4899',
    secondary: '#F59E0B',
    core: '#FCE7F3',
    particleShape: 'ring',
    riseSpeed: 0.55,
    orbitSpeed: 2.2,
    idleIntensity: 0.6,
    style: 'brawler-heavy',
  },
  geto: {
    archetype: 'curse-vortex',
    primary: '#9333EA',
    secondary: '#FBBF24',
    core: '#E9D5FF',
    particleShape: 'orb',
    riseSpeed: 0.66,
    orbitSpeed: 2.3,
    idleIntensity: 0.58,
    style: 'spear-staff',
  },
  yorozu: {
    archetype: 'liquid-chrome',
    primary: '#C084FC',
    secondary: '#E2E8F0',
    core: '#FFFFFF',
    particleShape: 'shard',
    riseSpeed: 0.65,
    orbitSpeed: 2.6,
    idleIntensity: 0.56,
    style: 'caster-float',
  },
  kusakabe: {
    archetype: 'simple-domain',
    primary: '#38BDF8',
    secondary: '#E2E8F0',
    core: '#FFFFFF',
    particleShape: 'ring',
    riseSpeed: 0.4,
    orbitSpeed: 1.9,
    idleIntensity: 0.52,
    style: 'blade-swift',
  },
  meguna: {
    archetype: 'malevolent-shrine',
    primary: '#A855F7',
    secondary: '#EF4444',
    core: '#FACC15',
    particleShape: 'slash',
    riseSpeed: 0.9,
    orbitSpeed: 3.1,
    idleIntensity: 0.98,
    style: 'sukuna',
  },
  heian_sukuna: {
    archetype: 'malevolent-shrine',
    primary: '#DC2626',
    secondary: '#F59E0B',
    core: '#FFFFFF',
    particleShape: 'slash',
    riseSpeed: 0.98,
    orbitSpeed: 3.4,
    idleIntensity: 1.0,
    style: 'sukuna',
  },
  admin: {
    archetype: 'malevolent-shrine',
    primary: '#FACC15',
    secondary: '#EF4444',
    core: '#FFFFFF',
    particleShape: 'slash',
    riseSpeed: 0.9,
    orbitSpeed: 3.1,
    idleIntensity: 1.0,
    style: 'sukuna',
  },
  ...CROSSOVER_AURA_PROFILES,
};

export function getAuraProfile(characterId: CharacterId): FighterAuraProfile {
  return FIGHTER_AURA_PROFILES[characterId] ?? FIGHTER_AURA_PROFILES.gojo;
}

/**
 * Fluid 3-phase fighting curve: anticipation pullback (<0.22) -> snappy strike (0.22..0.52)
 * -> cushioned follow-through & recoil (>0.52). Returns signed impulse in [-0.4, 1.0].
 */
export function fluidComboCurve(progress: number): number {
  const p = Math.max(0, Math.min(1, progress));
  if (p < 0.22) {
    const t = p / 0.22;
    return -0.34 * Math.sin(t * Math.PI);
  }
  if (p < 0.52) {
    const t = (p - 0.22) / 0.3;
    const easeOut = 1 - Math.pow(1 - t, 3);
    return easeOut;
  }
  const t = (p - 0.52) / 0.48;
  return Math.cos(t * Math.PI * 0.5);
}

/**
 * Smooth energy envelope [0..1] for slash arcs and motion smears across an attack frame.
 */
export function slashSmearIntensity(progress: number): number {
  const p = Math.max(0, Math.min(1, progress));
  if (p < 0.16) return 0;
  if (p < 0.46) return Math.sin(((p - 0.16) / 0.3) * Math.PI * 0.5);
  return Math.max(0, 1 - (p - 0.46) / 0.54);
}
