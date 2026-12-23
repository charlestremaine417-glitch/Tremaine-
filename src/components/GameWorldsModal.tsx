import { Anchor, Flame, Shield, Skull, Sparkles, Swords, X, Zap } from 'lucide-react';
import { GameScreenState } from '../game/types';

interface GameWorldsModalProps {
  onSelect: (screen: GameScreenState) => void;
  onClose: () => void;
}

const WORLDS: Array<{
  screen: GameScreenState;
  title: string;
  tag: string;
  desc: string;
  accent: string;
  icon: typeof Swords;
}> = [
  {
    screen: 'PLAYING_DRAGON_BALL',
    title: 'Dragon Ball Ki Arena 3D',
    tag: '3D Flight · Beam Clashes',
    desc: 'Free 3D flying combat with SSJ1–4 & Ultra Instinct, ki charging, Instant Transmission, and tug-of-war beam clashes.',
    accent: '#facc15',
    icon: Zap,
  },
  {
    screen: 'PLAYING_SOLO_LEVELING',
    title: 'Solo Leveling: Dungeon Raids',
    tag: 'Gates · Shadow Army',
    desc: 'Clear E–S rank glowing dungeon gates, level STR/AGI/VIT/INT, press Arise on defeated bosses, and Shadow Exchange.',
    accent: '#a855f7',
    icon: Skull,
  },
  {
    screen: 'PLAYING_DEMON_SLAYER',
    title: 'Demon Slayer: Breathing Battles',
    tag: 'Sword Dueling · Upper Moons',
    desc: 'Switch Water, Flame, Thunder, Sun, Moon & Demon Blood Art forms, perfect-parry red flashes, and defeat Upper Moons.',
    accent: '#38bdf8',
    icon: Flame,
  },
  {
    screen: 'PLAYING_TOWER_DEFENSE',
    title: 'Anime All-Stars Tower Defense',
    tag: 'Waves · Custom Fighters',
    desc: 'Place and evolve anime heroes — plus your own custom-made fighters — across 3 maps with raid bosses & Meteor Strike.',
    accent: '#22c55e',
    icon: Shield,
  },
  {
    screen: 'PLAYING_SHINOBI',
    title: 'Naruto: Shinobi Village War',
    tag: 'Wall-Run · Hand-Sign Jutsu',
    desc: 'Run across village rooftops, chain Z/X/C hand signs for +35% jutsu mastery, awaken Sage/Cloak/Susanoo, and hunt bounties.',
    accent: '#f97316',
    icon: Sparkles,
  },
  {
    screen: 'PLAYING_BLOX_FRUITS',
    title: 'Blox Fruits 3D',
    tag: 'Open Sea · 64 Fruits',
    desc: 'Sail Sea 1–3, awaken devil fruits, transform into 24 beasts, collect swords & races, and clear quests.',
    accent: '#fbbf24',
    icon: Anchor,
  },
];

export function GameWorldsModal({ onSelect, onClose }: GameWorldsModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2 className="text-xl font-black text-white">Anime Game Worlds</h2>
            <p className="text-xs text-slate-400">Pick any world to play right now — all progress saves automatically.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3.5 overflow-y-auto p-6 sm:grid-cols-2">
          {WORLDS.map((w) => {
            const Icon = w.icon;
            return (
              <button
                key={w.screen}
                type="button"
                onClick={() => onSelect(w.screen)}
                className="group flex flex-col items-start gap-2 rounded-xl border border-slate-800 bg-slate-950 p-4 text-left transition-all hover:border-slate-600 cursor-pointer"
              >
                <div className="flex w-full items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="flex h-9 w-9 items-center justify-center rounded-lg"
                      style={{ backgroundColor: `${w.accent}22`, color: w.accent }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-sm font-black text-white group-hover:text-sky-300 transition-colors">
                        {w.title}
                      </div>
                      <div className="text-[11px] font-medium text-slate-400">{w.tag}</div>
                    </div>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-slate-300">{w.desc}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
