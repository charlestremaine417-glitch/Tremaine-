import { useEffect, useState } from 'react';
import { Anchor, ArrowLeft, Flame, RotateCcw, Shield } from 'lucide-react';
import { arcadeSfx } from '../game/synthSfx';

export function GrandLineView({ onExit }: { onExit: () => void }) {
  const [wave, setWave] = useState(1);
  const [shipHp, setShipHp] = useState(100);
  const [enemyHp, setEnemyHp] = useState(120);
  const [enemyMax, setEnemyMax] = useState(120);
  const [haki, setHaki] = useState(30);
  const [bounty, setBounty] = useState<number>(() => Number(localStorage.getItem('grandline_bounty_v1') || 0));
  const [status, setStatus] = useState<'PLAYING' | 'GAME_OVER'>('PLAYING');
  const [log, setLog] = useState('Marine fleet spotted! Fire cannons or unleash Conqueror’s Haki.');

  const enemyLabel = wave % 3 === 0 ? `Warlord Fleet Lv.${wave}` : `Marine Cruiser Lv.${wave}`;

  useEffect(() => {
    if (status !== 'PLAYING') return;
    const id = window.setInterval(() => {
      setShipHp((hp) => {
        const next = Math.max(0, hp - Math.min(8, 2 + Math.floor(wave / 2)));
        if (next <= 0) {
          setStatus('GAME_OVER');
          arcadeSfx.fail();
        }
        return next;
      });
    }, 1500);
    return () => window.clearInterval(id);
  }, [status, wave]);

  const attack = (dmg: number, label: string, cost = 0, gain = 14) => {
    if (status !== 'PLAYING' || haki < cost) return;
    setHaki((h) => Math.max(0, Math.min(100, h - cost + gain)));
    setEnemyHp((hp) => {
      const left = Math.max(0, hp - dmg);
      if (left <= 0) {
        arcadeSfx.levelUp();
        const reward = wave * 50_000_000;
        const nb = bounty + reward;
        setBounty(nb);
        localStorage.setItem('grandline_bounty_v1', String(nb));
        const nw = wave + 1;
        const nm = 100 + nw * 45;
        setWave(nw);
        setEnemyMax(nm);
        setShipHp((s) => Math.min(100, s + 18));
        setLog(`Sank ${enemyLabel}! +฿${(reward / 1_000_000).toFixed(0)}M Bounty!`);
        return nm;
      }
      setLog(`${label} hit for ${dmg} dmg!`);
      return left;
    });
  };

  const restart = () => {
    setWave(1);
    setShipHp(100);
    setEnemyHp(120);
    setEnemyMax(120);
    setHaki(30);
    setStatus('PLAYING');
    setLog('Setting sail on the Grand Line!');
  };

  return (
    <div className="min-h-screen w-full bg-[#06111c] text-slate-100 p-4 sm:p-8">
      <div className="mx-auto flex max-w-4xl flex-col gap-5">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <button type="button" onClick={onExit} className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold hover:text-white cursor-pointer">
              <ArrowLeft className="h-3.5 w-3.5" /> Lobby
            </button>
            <h1 className="font-display text-2xl font-black text-amber-300">ONE PIECE: GRAND LINE BOUNTY</h1>
          </div>
          <div className="font-mono-tabular text-xs text-amber-300">
            BOUNTY <strong>฿{(bounty / 1_000_000).toLocaleString()}M</strong>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="flex items-center justify-between">
              <span className="font-display text-xl font-black text-amber-300">YOUR SHIP · WAVE {wave}</span>
              <span className="font-mono-tabular text-sm font-bold">{shipHp}% HULL</span>
            </div>
            <div className="mt-2 h-3.5 overflow-hidden rounded-full bg-slate-950">
              <div className="h-full bg-emerald-400 transition-all" style={{ width: `${shipHp}%` }} />
            </div>
            <div className="mt-4 flex justify-between text-xs text-slate-400 font-mono-tabular">
              <span>CONQUEROR’S HAKI</span>
              <span className="text-rose-400">{haki}%</span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-950">
              <div className="h-full bg-rose-500 transition-all" style={{ width: `${haki}%` }} />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="flex items-center justify-between">
              <span className="font-display text-xl font-black text-sky-300">{enemyLabel.toUpperCase()}</span>
              <span className="font-mono-tabular text-sm font-bold">{enemyHp}/{enemyMax} HP</span>
            </div>
            <div className="mt-2 h-3.5 overflow-hidden rounded-full bg-slate-950">
              <div className="h-full bg-sky-500 transition-all" style={{ width: `${(enemyHp / enemyMax) * 100}%` }} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-3 text-center text-sm font-bold text-slate-200">{log}</div>

        {status === 'PLAYING' ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <button type="button" onClick={() => { arcadeSfx.hit(false); attack(28, 'Broadside Cannon'); }} className="flex flex-col items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 p-4 text-xs font-black hover:border-amber-400 cursor-pointer">
              <Anchor className="h-5 w-5 text-amber-300" /> Broadside Cannon (+14 Haki)
            </button>
            <button type="button" onClick={() => { arcadeSfx.coin(); setShipHp((s) => Math.min(100, s + 22)); setLog('Carpenters patched the hull (+22% HP)!'); }} className="flex flex-col items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 p-4 text-xs font-black hover:border-emerald-400 cursor-pointer">
              <Shield className="h-5 w-5 text-emerald-400" /> Repair Hull (+22%)
            </button>
            <button type="button" disabled={haki < 50} onClick={() => { arcadeSfx.thunder(); attack(115, 'CONQUEROR’S HAKI BURST', 50, 0); }} className="flex flex-col items-center gap-1 rounded-xl border border-rose-500/60 bg-rose-500/20 p-4 text-xs font-black text-rose-200 hover:bg-rose-500/30 disabled:opacity-40 cursor-pointer">
              <Flame className="h-5 w-5 text-rose-400" /> Haki Burst (50 Haki · 115 DMG)
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <div className="font-display text-3xl font-black text-white">SHIP SUNK ON WAVE {wave}</div>
            <button type="button" onClick={restart} className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-6 py-2.5 text-sm font-black text-slate-950 cursor-pointer">
              <RotateCcw className="h-4 w-4" /> Set Sail Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
