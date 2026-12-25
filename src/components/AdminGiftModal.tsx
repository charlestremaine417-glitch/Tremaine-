import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Check, Copy, Crown, Gift, KeyRound, Trash2, Users, X } from 'lucide-react';

export interface AdminGiftRecord {
  id: string;
  code: string;
  label: string;
  maxUses: number;
  usesRemaining: number;
  usesCount: number;
  bonusCoins: number;
  revoked: boolean;
  createdAt: string;
  redeemedBy: Array<{ name: string; at: string }>;
}

interface AdminGiftModalProps {
  adminToken: string | null;
  onRequestOwnerSignIn: () => void;
  onClose: () => void;
}

export function AdminGiftModal({ adminToken, onRequestOwnerSignIn, onClose }: AdminGiftModalProps) {
  const [gifts, setGifts] = useState<AdminGiftRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [maxUses, setMaxUses] = useState<number>(1);
  const [bonusCoins, setBonusCoins] = useState<number>(1000);
  const [justCreated, setJustCreated] = useState<AdminGiftRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadGifts = useCallback(async () => {
    if (!adminToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/gifts', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setError('Owner session expired. Sign in again with your owner password.');
        return;
      }
      if (!res.ok) {
        setError(data?.error || 'Could not load gift codes.');
        return;
      }
      setGifts(Array.isArray(data.gifts) ? data.gifts : []);
    } catch {
      setError('Could not reach the game server.');
    } finally {
      setLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    void loadGifts();
  }, [loadGifts]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken || creating) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/gifts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          label: label.trim() || 'Friend Gift',
          maxUses,
          bonusCoins,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Could not generate gift code.');
        return;
      }
      const created = data.gift as AdminGiftRecord;
      setJustCreated(created);
      setLabel('');
      setGifts((prev) => [created, ...prev]);
    } catch {
      setError('Could not reach the game server.');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id: string) => {
    if (!adminToken) return;
    try {
      const res = await fetch(`/api/admin/gifts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.error || 'Could not revoke gift code.');
        return;
      }
      setGifts((prev) => prev.map((g) => (g.id === id ? { ...g, revoked: true } : g)));
    } catch {
      setError('Could not reach the game server.');
    }
  };

  const copyText = (text: string, id: string) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000);
  };

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-black/82 p-3 sm:p-5 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-400/45 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/90 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold leading-none text-white">
                Gift ADMIN Character
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Create gift codes to give friends the exclusive ADMIN fighter & bonus coins.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close gift panel"
            className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {!adminToken ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-amber-500/35 bg-amber-950/25 p-8 text-center">
              <KeyRound className="h-8 w-8 text-amber-300" />
              <div className="text-sm font-bold text-white">Owner verification needed</div>
              <p className="max-w-sm text-xs text-slate-300">
                Enter your owner password once per session to generate, copy, or revoke ADMIN gift codes.
              </p>
              <button
                type="button"
                onClick={onRequestOwnerSignIn}
                className="mt-1 flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                <Crown className="h-4 w-4" />
                Sign In as Owner
              </button>
            </div>
          ) : (
            <>
              {error && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-950/60 px-3.5 py-2.5 text-xs font-medium text-rose-200">
                  {error}
                </div>
              )}

              {/* Create Gift Form */}
              <form
                onSubmit={(e) => void handleCreate(e)}
                className="space-y-3 rounded-xl border border-slate-700/80 bg-slate-950/75 p-4"
              >
                <div className="text-xs font-black uppercase tracking-wider text-amber-300">
                  Create New Gift Code
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="gift-label" className="mb-1 block text-[11px] font-semibold text-slate-300">
                      For Who (optional)
                    </label>
                    <input
                      id="gift-label"
                      type="text"
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      maxLength={32}
                      placeholder="e.g. Jake"
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="gift-uses" className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Max Uses
                    </label>
                    <select
                      id="gift-uses"
                      value={maxUses}
                      onChange={(e) => setMaxUses(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                    >
                      <option value={1}>1 Person</option>
                      <option value={3}>3 People</option>
                      <option value={5}>5 People</option>
                      <option value={10}>10 People</option>
                      <option value={0}>Unlimited</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="gift-coins" className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Bonus Coins
                    </label>
                    <select
                      id="gift-coins"
                      value={bonusCoins}
                      onChange={(e) => setBonusCoins(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                    >
                      <option value={0}>None (ADMIN only)</option>
                      <option value={1000}>+1,000 Coins</option>
                      <option value={5000}>+5,000 Coins</option>
                      <option value={25000}>+25,000 Coins</option>
                    </select>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-400 py-2.5 text-xs font-black text-slate-950 transition-colors hover:bg-amber-300 disabled:opacity-60 cursor-pointer"
                >
                  <Gift className="h-4 w-4" />
                  {creating ? 'Generating...' : 'Generate ADMIN Gift Code'}
                </button>
              </form>

              {/* Newly Created Spotlight */}
              {justCreated && (
                <div className="rounded-xl border border-emerald-500/45 bg-emerald-950/35 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                        Gift Code Ready for {justCreated.label}
                      </div>
                      <div className="mt-1 font-mono text-2xl font-black tracking-wider text-white">
                        {justCreated.code}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyText(justCreated.code, `spot-${justCreated.id}`)}
                        className="flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-2 text-xs font-black text-slate-950 hover:bg-emerald-300 cursor-pointer"
                      >
                        {copiedId === `spot-${justCreated.id}` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedId === `spot-${justCreated.id}` ? 'Copied!' : 'Copy Code'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            `Open Shibuya Shenanigans -> Sign In -> Gift Code and enter ${justCreated.code} to unlock the ADMIN fighter${justCreated.bonusCoins > 0 ? ` + ${justCreated.bonusCoins.toLocaleString()} coins` : ''}!`,
                            `msg-${justCreated.id}`
                          )
                        }
                        className="rounded-lg border border-emerald-400/50 bg-emerald-950/60 px-3 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-900/60 cursor-pointer"
                      >
                        {copiedId === `msg-${justCreated.id}` ? 'Copied Msg!' : 'Copy Message'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Active / Past Codes */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-slate-400">
                    <Users className="h-3.5 w-3.5" />
                    Issued Gift Codes ({gifts.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => void loadGifts()}
                    className="text-xs font-semibold text-sky-300 hover:text-sky-200 cursor-pointer"
                  >
                    {loading ? 'Refreshing...' : 'Refresh'}
                  </button>
                </div>

                {gifts.length === 0 ? (
                  <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-6 text-center text-xs text-slate-400">
                    No gift codes yet. Generate one above to share the ADMIN fighter!
                  </div>
                ) : (
                  <div className="space-y-2">
                    {gifts.map((g) => {
                      const depleted = g.maxUses > 0 && g.usesRemaining <= 0;
                      const active = !g.revoked && !depleted;
                      return (
                        <div
                          key={g.id}
                          className={`rounded-xl border px-3.5 py-3 ${
                            active
                              ? 'border-slate-700 bg-slate-950/75'
                              : 'border-slate-800 bg-slate-950/40 opacity-65'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span className="font-mono text-sm font-black tracking-wide text-white">
                                {g.code}
                              </span>
                              <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-200">
                                {g.label}
                              </span>
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                  g.revoked
                                    ? 'bg-rose-950 text-rose-300'
                                    : depleted
                                    ? 'bg-slate-800 text-slate-400'
                                    : 'bg-emerald-950 text-emerald-300'
                                }`}
                              >
                                {g.revoked
                                  ? 'Revoked'
                                  : g.maxUses === 0
                                  ? `${g.usesCount} used · Unlimited`
                                  : `${g.usesRemaining}/${g.maxUses} left`}
                              </span>
                              {g.bonusCoins > 0 && (
                                <span className="text-[10px] font-bold text-amber-300">
                                  +{g.bonusCoins.toLocaleString()}c
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5">
                              {active && (
                                <button
                                  type="button"
                                  onClick={() => copyText(g.code, g.id)}
                                  className="flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
                                >
                                  {copiedId === g.id ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                                  {copiedId === g.id ? 'Copied' : 'Copy'}
                                </button>
                              )}
                              {!g.revoked && (
                                <button
                                  type="button"
                                  onClick={() => void handleRevoke(g.id)}
                                  title="Revoke code"
                                  className="rounded-md border border-rose-500/35 px-2 py-1 text-rose-300 hover:bg-rose-950/60 cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </div>
                          {g.redeemedBy.length > 0 && (
                            <div className="mt-1.5 text-[11px] text-slate-400">
                              Claimed by: {g.redeemedBy.map((r) => r.name).join(', ')}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
