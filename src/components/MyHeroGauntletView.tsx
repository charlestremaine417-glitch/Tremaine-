import { useState } from 'react';
import { ArrowLeft, Flame, RotateCcw, Shield, Snowflake, Zap } from 'lucide-react';
import { arcadeSfx } from '../game/synthSfx';

const QUIRKS = [
  { id: 'ofa', name: 'One For All', move: 'Detroit Smash', dmg: 62, color: '#10b981', icon: Zap },
  { id: 'exp', name: 'Explosion', move: 'Howitzer Impact', dmg: 74, color: '#f97316', icon: Flame },
  { id: 'hch', name: 'Half-Cold Half-Hot', move: 'Flashfreeze Heatwave', dmg: 68, color: '#38bdf8', icon: Snowflake },
  { id: 'zg', name: 'Zero Gravity', move: 'Meteor Storm', dmg: 56, color: '#f472b6', icon: Shield },
] as const;

const VILLAINS = ['Sludge Villain', 'Stain', 'High-End Nomu', 'Dabi', 'Shigaraki', 'All For One'];

export function MyHeroGauntletView({ onExit }: { onExit: () => void }) {
  const [stage, setStage] = useState(0);
  const [heroHp, setHeroHp] = useState(400);
  const [villainHp, setVillainHp] = useState(200);
  const [plusUltra, setPlusUltra] = useState(25);
  const [bestStage, setBestStage] = useState<number>(() => Number(localStorage.getItem('mha_best_v1') || 0));
  const [status, setStatus] = useState<'PLAYING' | 'DEFEAT' | 'CLEAR'>('PLAYING');
  const [log, setLog] = useState('Choose a Quirk to strike the villain!');

  const maxVillainHp = 200 + stage * 95;

  const useQuirk = (q: (typeof QUIRKS)[number], isUltra = false) => {
    if (status !== 'PLAYING') return;
    const dmg = isUltra ? Math.round(q.dmg * 2.4) : q.dmg + Math.floor(Math.random() * 18);
    if (isUltra) {
      setPlusUltra(0);
      arcadeSfx.beamFire();
    } else {
      setPlusUltra((p) => Math.min(100, p + 26));
      arcadeSfx.hit(true);
    }

    const left = Math.max(0, villainHp - dmg);
    if (left <= 0) {
      arcadeSfx.levelUp();
      const cleared = stage + 1;
      if (cleared > bestStage) {
        setBestStage(cleared);
        localStorage.setItem('mha_best_v1', String(cleared));
      }
      if (stage >= VILLAINS.length - 1) {
        setVillainHp(0);
        setStatus('CLEAR');
        setLog('All League villains defeated! PLUS ULTRA!');
        return;
      }
      const ns = stage + 1;
      setStage(ns);
      setVillainHp(200 + ns * 95);
      setHeroHp((h) => Math.min(400, h + 70));
      setLog(`KO! ${VILLAINS[stage]} down — next up: ${VILLAINS[ns]}!`);
      return;
    }

    setVillainHp(left);
    const counter = 28 + stage * 9;
    const nextHero = Math.max(0, heroHp - counter);
    setHeroHp(nextHero);
    setLog(`${q.move} dealt ${dmg}! ${VILLAINS[stage]} countered for ${counter}.`);
    if (nextHero <= 0) {
      setStatus('DEFEAT');
      arcadeSfx.fail();
    }
  };

  const restart = () => {
    setStage(0);
    setHeroHp(400);
    setVillainHp(200);
    setPlusUltra(25);
    setStatus('PLAYING');
    setLog('UA Hero Gauntlet restarted!');
  };

  return (
    <div className="min-h-screen w-full bg-[#080d14] text-slate-100 p-4 sm:p-8">
      <div className="mx-auto flex max-w-4xl flex-col gap-5">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <button type="button" onClick={onExit} className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold hover:text-white cursor-pointer">
              <ArrowLeft className="h-3.5 w-3.5" /> Lobby
            </button>
            <h1 className="font-display text-2xl font-black text-emerald-300">MY HERO: UA GAUNTLET</h1>
          </div>
          <div className="font-mono-tabular text-xs text-slate-400">
            BEST <strong className="text-emerald-300">{bestStage}/{VILLAINS.length}</strong>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="flex justify-between font-mono-tabular text-sm font-bold">
              <span className="text-emerald-300">UA HERO</span>
              <span>{heroHp}/400 HP</span>
            </div>
            <div className="mt-2 h-3.5 overflow-hidden rounded-full bg-slate-950">
              <div className="h-full bg-emerald-400 transition-all" style={{ width: `${(heroHp / 400) * 100}%` }} />
            </div>
            <div className="mt-4 flex justify-between text-xs text-slate-400 font-mono-tabular">
              <span>PLUS ULTRA</span>
              <span className="text-amber-300">{plusUltra}%</span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-950">
              <div className="h-full bg-amber-400 transition-all" style={{ width: `${plusUltra}%` }} />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="flex justify-between font-mono-tabular text-sm font-bold">
              <span className="text-rose-400">{VILLAINS[stage].toUpperCase()} ({stage + 1}/{VILLAINS.length})</span>
              <span>{villainHp}/{maxVillainHp} HP</span>
            </div>
            <div className="mt-2 h-3.5 overflow-hidden rounded-full bg-slate-950">
              <div className="h-full bg-rose-500 transition-all" style={{ width: `${(villainHp / maxVillainHp) * 100}%` }} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-3 text-center text-sm font-bold text-slate-200">{log}</div>

        {status === 'PLAYING' ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {QUIRKS.map((q) => {
                const Icon = q.icon;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => useQuirk(q)}
                    className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 p-4 text-xs font-black hover:border-white cursor-pointer"
                  >
                    <Icon className="h-6 w-6" style={{ color: q.color }} />
                    <span className="text-white">{q.name}</span>
                    <span className="text-[10px] text-slate-400">{q.move}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={plusUltra < 100}
              onClick={() => useQuirk(QUIRKS[0], true)}
              className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-3.5 text-sm font-black text-slate-950 disabled:opacity-35 cursor-pointer"
            >
              {plusUltra >= 100 ? 'UNLEASH 1,000,000% PLUS ULTRA SMASH!' : `Charge Plus Ultra (${plusUltra}%)`}
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <div className="font-display text-3xl font-black text-white">
              {status === 'CLEAR' ? 'SYMBOL OF PEACE VICTORY!' : 'DEFEATED'}
            </div>
            <button type="button" onClick={restart} className="flex items-center gap-1.5 rounded-xl bg-emerald-400 px-6 py-2.5 text-sm font-black text-slate-950 cursor-pointer">
              <RotateCcw className="h-4 w-4" /> Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
