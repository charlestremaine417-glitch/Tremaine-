import { useMemo, useState } from 'react';
import { Check, Coins, Crown, Lock, ShoppingBag, Sparkles, X } from 'lucide-react';
import { CHARACTER_LIST } from '../game/characters';
import {
  COSMETIC_CATALOG,
  CosmeticCategory,
  EconomyState,
  GachaPullResult,
  RARITY_META,
  SPIN_COST_FIVE,
  SPIN_COST_SINGLE,
  buyFighter,
  getFighterPrice,
  isFighterUnlocked,
  performGachaSpins,
  saveEconomyState,
} from '../game/economy';
import { CharacterId } from '../game/types';
import { FighterPortrait } from './FighterPortrait';

interface GachaSpinModalProps {
  economy: EconomyState;
  initialTab?: 'spin' | 'shop' | 'locker';
  onChangeEconomy: (next: EconomyState) => void;
  onSelectFighter?: (id: CharacterId) => void;
  onClose: () => void;
}

const CAT_LABELS: Record<CosmeticCategory, string> = {
  aura: 'Aura Trails',
  domain: 'Domain Colors',
  skin: 'Anime Skins',
  pose: 'Victory Poses',
};

export function GachaSpinModal({
  economy,
  initialTab = 'spin',
  onChangeEconomy,
  onSelectFighter,
  onClose,
}: GachaSpinModalProps) {
  const [tab, setTab] = useState<'spin' | 'shop' | 'locker'>(initialTab);
  const [spinning, setSpinning] = useState(false);
  const [spinTicker, setSpinTicker] = useState(0);
  const [results, setResults] = useState<GachaPullResult[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shopFilter, setShopFilter] = useState<'locked' | 'all'>('locked');
  const [lockerCat, setLockerCat] = useState<CosmeticCategory>('aura');

  const fighterPool = useMemo(
    () =>
      CHARACTER_LIST.map((c) => ({
        id: c.id,
        name: c.name,
        color: c.primaryColor,
        accent: c.secondaryColor,
      })),
    []
  );

  const runSpin = (count: 1 | 5) => {
    if (spinning) return;
    setErrorMsg(null);
    const cost = count === 5 ? SPIN_COST_FIVE : SPIN_COST_SINGLE;
    if (economy.coins < cost) {
      setErrorMsg(`Need ${cost - economy.coins} more Coins — fight matches or Boss Rush to earn Coins!`);
      return;
    }
    setSpinning(true);
    setResults([]);
    let tick = 0;
    const iv = window.setInterval(() => {
      tick += 1;
      setSpinTicker(tick);
      if (tick >= 16) {
        window.clearInterval(iv);
        const out = performGachaSpins(economy, count, fighterPool);
        if (!out.ok) {
          setErrorMsg(out.reason || 'Could not spin.');
        } else {
          onChangeEconomy(out.next);
          setResults(out.results);
        }
        setSpinning(false);
      }
    }, 65);
  };

  const handleBuy = (id: CharacterId) => {
    setErrorMsg(null);
    const res = buyFighter(economy, id);
    if (!res.ok) {
      setErrorMsg(res.reason || 'Cannot unlock fighter.');
      return;
    }
    onChangeEconomy(res.next);
    if (onSelectFighter) onSelectFighter(id);
  };

  const handleEquip = (cat: CosmeticCategory, itemId: string) => {
    const field =
      cat === 'aura'
        ? 'equippedAura'
        : cat === 'domain'
          ? 'equippedDomain'
          : cat === 'skin'
            ? 'equippedSkin'
            : 'equippedPose';
    const next: EconomyState = {
      ...economy,
      [field]: economy[field] === itemId ? null : itemId,
    };
    saveEconomyState(next);
    onChangeEconomy(next);
  };

  const shopList = useMemo(() => {
    return CHARACTER_LIST.filter((c) => {
      if (shopFilter === 'locked') return !isFighterUnlocked(economy, c.id);
      return true;
    }).sort((a, b) => {
      const pa = getFighterPrice(a.id);
      const pb = getFighterPrice(b.id);
      const va = pa === 'owner-exclusive' ? 10000 : pa === 'ranked-exclusive' ? 9999 : pa;
      const vb = pb === 'owner-exclusive' ? 10000 : pb === 'ranked-exclusive' ? 9999 : pb;
      return va - vb;
    });
  }, [economy, shopFilter]);

  const unlockedCount = CHARACTER_LIST.filter((c) => isFighterUnlocked(economy, c.id)).length;
  const previewFighter = fighterPool[spinTicker % fighterPool.length];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-5 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-500/35 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/90 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-black leading-none text-white">
                MYSTERY SPIN · FIGHTER SHOP · SKINS
              </h2>
              <p className="mt-1 text-[11px] text-slate-400">
                Unlocked <strong className="text-sky-300">{unlockedCount}/{CHARACTER_LIST.length}</strong> fighters · Spins: <strong className="text-white">{economy.totalSpins}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 font-mono-tabular text-sm font-black text-amber-300">
              <Coins className="h-4 w-4" />
              {economy.coins.toLocaleString()}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1.5 border-b border-slate-800 bg-slate-950/50 px-5 py-2">
          <button
            type="button"
            onClick={() => setTab('spin')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-black cursor-pointer ${
              tab === 'spin' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" /> Mystery Spin
          </button>
          <button
            type="button"
            onClick={() => setTab('shop')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-black cursor-pointer ${
              tab === 'shop' ? 'bg-sky-400 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5" /> Buy Fighters
          </button>
          <button
            type="button"
            onClick={() => setTab('locker')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-black cursor-pointer ${
              tab === 'locker' ? 'bg-purple-400 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Crown className="h-3.5 w-3.5" /> Skins & Auras ({economy.unlockedCosmetics.length})
          </button>
        </div>

        {errorMsg && (
          <div className="mx-5 mt-3 rounded-lg border border-rose-500/45 bg-rose-950/60 px-3 py-2 text-xs font-bold text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'spin' && (
            <div className="flex flex-col items-center gap-5">
              {/* Roulette Display */}
              <div
                className="relative flex w-full max-w-xl flex-col items-center justify-center rounded-2xl border-2 bg-slate-950/90 p-6 text-center shadow-inner"
                style={{
                  borderColor: spinning ? previewFighter?.color || '#facc15' : '#334155',
                  boxShadow: spinning ? `0 0 40px ${previewFighter?.color || '#facc15'}44` : undefined,
                }}
              >
                {spinning ? (
                  <div className="flex flex-col items-center gap-2 animate-pulse">
                    <Sparkles className="h-10 w-10 text-amber-300 animate-spin" />
                    <div
                      className="font-display text-3xl font-black uppercase tracking-wide"
                      style={{ color: previewFighter?.color || '#facc15' }}
                    >
                      {previewFighter?.name || 'ROLLING...'}
                    </div>
                    <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                      Spinning Fate...
                    </div>
                  </div>
                ) : results.length > 0 ? (
                  <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {results.map((r, idx) => {
                      const rm = RARITY_META[r.rarity];
                      return (
                        <div
                          key={`${r.id}-${idx}`}
                          className="flex flex-col items-center rounded-xl border-2 bg-slate-900 p-3 text-center shadow-lg"
                          style={{
                            borderColor: rm.color,
                            boxShadow: `0 0 24px ${rm.color}33`,
                          }}
                        >
                          <span
                            className="rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-slate-950"
                            style={{ backgroundColor: rm.color }}
                          >
                            {rm.label} · {r.kind === 'fighter' ? 'FIGHTER' : r.category?.toUpperCase()}
                          </span>
                          <div className="mt-2 font-display text-xl font-black leading-tight text-white">
                            {r.name}
                          </div>
                          <div className="mt-1 text-[10px] font-semibold text-slate-300">
                            {r.subtitle}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <Sparkles className="h-9 w-9 text-amber-300" />
                    <div className="font-display text-2xl font-black text-white">
                      SPIN FOR FIGHTERS, SKINS, AURAS & DOMAIN COLORS
                    </div>
                    <div className="flex flex-wrap justify-center gap-2 text-[10px] font-black uppercase">
                      <span className="text-slate-400">Common 28%</span>
                      <span className="text-sky-300">Rare 32%</span>
                      <span className="text-purple-300">Epic 23%</span>
                      <span className="text-amber-300">Legendary 12%</span>
                      <span className="text-rose-400">Mythic 5%</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Spin Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={spinning}
                  onClick={() => runSpin(1)}
                  className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 shadow-lg hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  1x Spin ({SPIN_COST_SINGLE} Coins)
                </button>
                <button
                  type="button"
                  disabled={spinning}
                  onClick={() => runSpin(5)}
                  className="flex items-center gap-2 rounded-xl border border-rose-300 bg-gradient-to-r from-amber-400 via-rose-500 to-purple-500 px-6 py-3 text-sm font-black text-white shadow-lg hover:brightness-110 disabled:opacity-50 cursor-pointer"
                >
                  <Crown className="h-4 w-4" />
                  5x Multi-Spin ({SPIN_COST_FIVE} Coins · Rare+!)
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                Earn Coins from every 2D/3D fight, Boss Rush wave, Ranked PvP match, and mini-game! Duplicates auto-refund Coins.
              </p>
            </div>
          )}

          {tab === 'shop' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShopFilter('locked')}
                  className={`rounded-lg px-3 py-1 text-[11px] font-black cursor-pointer ${
                    shopFilter === 'locked' ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  Locked Only ({CHARACTER_LIST.length - unlockedCount})
                </button>
                <button
                  type="button"
                  onClick={() => setShopFilter('all')}
                  className={`rounded-lg px-3 py-1 text-[11px] font-black cursor-pointer ${
                    shopFilter === 'all' ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  All Fighters ({CHARACTER_LIST.length})
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                {shopList.map((f) => {
                  const unlocked = isFighterUnlocked(economy, f.id);
                  const price = getFighterPrice(f.id);
                  return (
                    <div
                      key={f.id}
                      className="flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-950/90"
                    >
                      <div className="relative h-24 w-full overflow-hidden bg-slate-900">
                        <FighterPortrait character={f} className={unlocked ? '' : 'opacity-65 grayscale-[35%]'} />
                        {!unlocked && (
                          <div className="absolute right-1.5 top-1.5 rounded-md bg-black/75 p-1 text-amber-300">
                            <Lock className="h-3 w-3" />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
                        <div>
                          <div className="truncate font-display text-base font-black text-white leading-tight">
                            {f.name}
                          </div>
                          <div className="truncate text-[10px] text-slate-400">{f.title}</div>
                        </div>
                        {unlocked ? (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectFighter?.(f.id);
                              onClose();
                            }}
                            className="flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-500/20 py-1.5 text-[11px] font-black text-emerald-300 hover:bg-emerald-500/30 cursor-pointer"
                          >
                            <Check className="h-3 w-3" /> Owned · Pick
                          </button>
                        ) : price === 'owner-exclusive' ? (
                          <div className="flex w-full items-center justify-center gap-1 rounded-lg border border-amber-400/60 bg-amber-950/60 py-1.5 text-[10px] font-black text-amber-300">
                            <Crown className="h-3 w-3" /> Owner Only
                          </div>
                        ) : price === 'ranked-exclusive' ? (
                          <button
                            type="button"
                            onClick={() => setTab('spin')}
                            className="flex w-full items-center justify-center gap-1 rounded-lg border border-rose-500/50 bg-rose-950/60 py-1.5 text-[10px] font-black text-rose-200 hover:bg-rose-900/70 cursor-pointer"
                          >
                            <Crown className="h-3 w-3" /> Roll or #1 Ranked
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleBuy(f.id)}
                            className={`flex w-full items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-black cursor-pointer ${
                              economy.coins >= price
                                ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                                : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                            }`}
                          >
                            <Coins className="h-3 w-3" /> Buy {price}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'locker' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(['aura', 'domain', 'skin', 'pose'] as CosmeticCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setLockerCat(cat)}
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-black cursor-pointer ${
                      lockerCat === cat ? 'bg-purple-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {CAT_LABELS[cat]}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                {COSMETIC_CATALOG.filter((c) => c.category === lockerCat).map((item) => {
                  const owned = economy.unlockedCosmetics.includes(item.id);
                  const eqId =
                    lockerCat === 'aura'
                      ? economy.equippedAura
                      : lockerCat === 'domain'
                        ? economy.equippedDomain
                        : lockerCat === 'skin'
                          ? economy.equippedSkin
                          : economy.equippedPose;
                  const equipped = eqId === item.id;
                  const rm = RARITY_META[item.rarity];
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-2 rounded-xl border bg-slate-950/90 p-3"
                      style={{ borderColor: equipped ? '#ffffff' : owned ? `${rm.color}88` : '#1e293b' }}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="rounded-full px-2 py-0.5 text-[9px] font-black uppercase text-slate-950"
                            style={{ backgroundColor: rm.color }}
                          >
                            {rm.label}
                          </span>
                          <span
                            className="h-4 w-4 rounded-full border border-white/50"
                            style={{ background: `linear-gradient(135deg, ${item.color}, ${item.accent})` }}
                          />
                        </div>
                        <div className="mt-2 font-display text-lg font-black text-white leading-tight">
                          {item.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">{item.description}</div>
                      </div>
                      {owned ? (
                        <button
                          type="button"
                          onClick={() => handleEquip(lockerCat, item.id)}
                          className={`rounded-lg py-1.5 text-[11px] font-black cursor-pointer ${
                            equipped
                              ? 'bg-emerald-400 text-slate-950'
                              : 'bg-slate-800 text-white hover:bg-slate-700'
                          }`}
                        >
                          {equipped ? 'Equipped (Tap to Remove)' : 'Equip'}
                        </button>
                      ) : (
                        <div className="rounded-lg bg-slate-900 py-1.5 text-center text-[10px] font-bold text-slate-500">
                          Locked · Roll in Mystery Spin
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
