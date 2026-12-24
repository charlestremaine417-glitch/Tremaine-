import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, RotateCcw, Swords, Zap } from 'lucide-react';
import { arcadeSfx } from '../game/synthSfx';

const ESPADA = [
  { name: 'Grimmjow', title: 'Sexta Espada', hp: 320, atk: 24, color: '#38bdf8' },
  { name: 'Ulquiorra', title: 'Cuarta Espada', hp: 460, atk: 34, color: '#10b981' },
  { name: 'Aizen', title: 'Hogyoku Ascended', hp: 620, atk: 44, color: '#c084fc' },
  { name: 'Yhwach', title: 'The Almighty', hp: 820, atk: 54, color: '#facc15' },
];

export function BleachSoulView({ onExit }: { onExit: () => void }) {
  const [idx, setIdx] = useState(0);
  const [playerHp, setPlayerHp] = useState(500);
  const [enemyHp, setEnemyHp] = useState(ESPADA[0].hp);
  const [reiatsu, setReiatsu] = useState(40);
  const [bankai, setBankai] = useState(false);
  const [log, setLog] = useState('Shunpo ready! Strike or fire Getsuga Tensho.');
  const [status, setStatus] = useState<'PLAYING' | 'VICTORY' | 'DEFEAT'>('PLAYING');
  const [enemyCharge, setEnemyCharge] = useState(0);
  const [wins, setWins] = useState<number>(() => Number(localStorage.getItem('bleach_wins_v1') || 0));

  const boss = ESPADA[idx];

  const resetBoss = useCallback((nextIdx: number) => {
    setIdx(nextIdx);
    setPlayerHp(500);
    setEnemyHp(ESPADA[nextIdx].hp);
    setReiatsu(45);
    setBankai(false);
    setEnemyCharge(0);
    setStatus('PLAYING');
    setLog(`Facing ${ESPADA[nextIdx].name} — ${ESPADA[nextIdx].title}!`);
  }, []);

  useEffect(() => {
    if (status !== 'PLAYING') return;
    const id = window.setInterval(() => {
      setEnemyCharge((c) => {
        const next = c + (idx + 2) * 3.2;
        if (next >= 100) {
          arcadeSfx.hit(true);
          setPlayerHp((hp) => {
            const left = Math.max(0, hp - boss.atk);
            if (left <= 0) {
              setStatus('DEFEAT');
              arcadeSfx.fail();
            }
            return left;
          });
          setLog(`${boss.name} fired a Cero Oscuras for ${boss.atk} dmg!`);
          return 0;
        }
        return next;
      });
    }, 120);
    return () => window.clearInterval(id);
  }, [boss.atk, boss.name, idx, status]);

  const dealDamage = (dmg: number, msg: string, cost = 0, gain = 0) => {
    if (status !== 'PLAYING') return;
    if (reiatsu < cost) {
      setLog('Not enough Spiritual Pressure (Reiatsu)!');
      return;
    }
    const total = Math.round(dmg * (bankai ? 1.55 : 1));
    setReiatsu((r) => Math.max(0, Math.min(100, r - cost + gain)));
    setEnemyHp((hp) => {
      const left = Math.max(0, hp - total);
      if (left <= 0) {
        arcadeSfx.levelUp();
        const nw = wins + 1;
        setWins(nw);
        localStorage.setItem('bleach_wins_v1', String(nw));
        setStatus('VICTORY');
      }
      return left;
    });
    setLog(`${msg} (${total} dmg)`);
  };

  return (
    <div className="min-h-screen w-full bg-[#060911] text-slate-100 p-4 sm:p-8">
      <div className="mx-auto flex max-w-4xl flex-col gap-5">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <button type="button" onClick={onExit} className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold hover:text-white cursor-pointer">
              <ArrowLeft className="h-3.5 w-3.5" /> Lobby
            </button>
            <h1 className="font-display text-2xl font-black text-white">BLEACH: SOUL SOCIETY DUEL</h1>
          </div>
          <div className="font-mono-tabular text-xs text-slate-400">
            WINS <strong className="text-sky-300">{wins}</strong>
          </div>
        </header>

        <div className="flex flex-wrap gap-2">
          {ESPADA.map((e, i) => (
            <button
              key={e.name}
              type="button"
              onClick={() => resetBoss(i)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                i === idx ? 'border-white bg-slate-800 text-white' : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
              }`}
            >
              {e.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="flex items-center justify-between">
              <span className="font-display text-xl font-black text-sky-300">
                ICHIGO {bankai ? '· BANKAI' : ''}
              </span>
              <span className="font-mono-tabular text-sm font-bold text-white">{playerHp}/500 HP</span>
            </div>
            <div className="mt-2 h-3.5 overflow-hidden rounded-full bg-slate-950">
              <div className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all" style={{ width: `${(playerHp / 500) * 100}%` }} />
            </div>
            <div className="mt-4 flex items-center justify-between text-xs text-slate-400 font-mono-tabular">
              <span>REIATSU</span>
              <span className="text-amber-300">{Math.round(reiatsu)}%</span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-950">
              <div className="h-full bg-amber-400 transition-all" style={{ width: `${reiatsu}%` }} />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-display text-xl font-black" style={{ color: boss.color }}>{boss.name.toUpperCase()}</div>
                <div className="text-xs text-slate-400">{boss.title}</div>
              </div>
              <span className="font-mono-tabular text-sm font-bold text-white">{enemyHp}/{boss.hp} HP</span>
            </div>
            <div className="mt-2 h-3.5 overflow-hidden rounded-full bg-slate-950">
              <div className="h-full transition-all" style={{ width: `${(enemyHp / boss.hp) * 100}%`, backgroundColor: boss.color }} />
            </div>
            <div className="mt-4 flex items-center justify-between text-xs text-slate-400 font-mono-tabular">
              <span>CERO CHARGE</span>
              <span className="text-rose-400">{Math.round(enemyCharge)}%</span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-950">
              <div className="h-full bg-rose-500 transition-all" style={{ width: `${enemyCharge}%` }} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-3 text-center text-sm font-bold text-slate-200">
          {log}
        </div>

        {status === 'PLAYING' ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => { arcadeSfx.slash(); dealDamage(34, 'Zangetsu Slash!', 0, 16); }}
              className="flex flex-col items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 p-4 text-xs font-black hover:border-sky-400 cursor-pointer"
            >
              <Swords className="h-5 w-5 text-sky-400" />
              Zangetsu Slash
              <span className="text-[10px] text-slate-400">+16 Reiatsu</span>
            </button>
            <button
              type="button"
              onClick={() => { arcadeSfx.teleport(); setEnemyCharge((c) => Math.max(0, c - 45)); setLog('Shunpo Flash Step! Delayed enemy Cero.'); setReiatsu((r) => Math.min(100, r + 10)); }}
              className="flex flex-col items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 p-4 text-xs font-black hover:border-emerald-400 cursor-pointer"
            >
              <Zap className="h-5 w-5 text-emerald-400" />
              Shunpo Step
              <span className="text-[10px] text-slate-400">Interrupt Cero</span>
            </button>
            <button
              type="button"
              onClick={() => { arcadeSfx.beamFire(); dealDamage(78, 'GETSUGA TENSHO!', 30, 0); }}
              className="flex flex-col items-center gap-1 rounded-xl border border-amber-500/50 bg-amber-500/15 p-4 text-xs font-black text-amber-200 hover:bg-amber-500/25 cursor-pointer"
            >
              <Zap className="h-5 w-5 text-amber-300" />
              Getsuga Tensho
              <span className="text-[10px] text-amber-300/80">30 Reiatsu</span>
            </button>
            <button
              type="button"
              disabled={bankai || reiatsu < 60}
              onClick={() => { arcadeSfx.transform(); setBankai(true); setReiatsu((r) => r - 60); setPlayerHp((hp) => Math.min(500, hp + 120)); setLog('BANKAI: TENSA ZANGETSU! (+55% DMG & +120 HP)'); }}
              className={`flex flex-col items-center gap-1 rounded-xl border p-4 text-xs font-black cursor-pointer ${
                bankai
                  ? 'border-rose-500 bg-rose-500/20 text-rose-200 cursor-default'
                  : reiatsu >= 60
                  ? 'border-rose-400 bg-rose-500 text-white hover:bg-rose-400'
                  : 'border-slate-800 bg-slate-950 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Swords className="h-5 w-5" />
              {bankai ? 'BANKAI ACTIVE' : 'Release Bankai'}
              <span className="text-[10px]">{bankai ? '1.55x DMG' : '60 Reiatsu'}</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center">
            <div className="font-display text-3xl font-black text-white">
              {status === 'VICTORY' ? `${boss.name.toUpperCase()} DEFEATED!` : 'DEFEATED BY ' + boss.name.toUpperCase()}
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={() => resetBoss(idx)} className="flex items-center gap-1.5 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-black text-slate-950 cursor-pointer">
                <RotateCcw className="h-4 w-4" /> Rematch
              </button>
              {status === 'VICTORY' && idx < ESPADA.length - 1 && (
                <button type="button" onClick={() => resetBoss(idx + 1)} className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-black text-slate-950 cursor-pointer">
                  Next Boss: {ESPADA[idx + 1].name}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
