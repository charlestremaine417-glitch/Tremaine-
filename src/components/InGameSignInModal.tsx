import { FormEvent, useEffect, useState } from 'react';
import { Crown, Gift, KeyRound, Lock, LogIn, Mail, User as UserIcon, UserPlus, X } from 'lucide-react';
import { formatAuthError, signInWithEmail, signInWithGoogle, signUpWithEmail } from '../game/cloudSync';

export type SignInTab = 'owner' | 'gift' | 'account';

interface InGameSignInModalProps {
  defaultPlayerName?: string;
  initialTab?: SignInTab;
  showOwnerTab?: boolean;
  initialError?: string | null;
  adminToken?: string | null;
  onOwnerAuthenticated: (token: string) => void;
  onGiftRedeemed: (bonusCoins: number, label: string) => void;
  onSuccess: (displayName?: string) => void;
  onClose: () => void;
}

export function InGameSignInModal({
  defaultPlayerName = '',
  initialTab = 'account',
  showOwnerTab = false,
  initialError = null,
  adminToken = null,
  onOwnerAuthenticated,
  onGiftRedeemed,
  onSuccess,
  onClose,
}: InGameSignInModalProps) {
  const safeInitialTab: SignInTab = !showOwnerTab && initialTab === 'owner' ? 'account' : initialTab;
  const [tab, setTab] = useState<SignInTab>(safeInitialTab);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState(defaultPlayerName);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [ownerConfirm, setOwnerConfirm] = useState('');
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [giftCode, setGiftCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!showOwnerTab) return;
    let active = true;
    const headers: Record<string, string> = {};
    if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
    fetch('/api/admin/status', { headers })
      .then((r) => r.json())
      .then((d: { needsSetup?: boolean }) => {
        if (active) setNeedsSetup(Boolean(d?.needsSetup));
      })
      .catch(() => {
        if (active) setNeedsSetup(false);
      });
    return () => {
      active = false;
    };
  }, [adminToken, showOwnerTab]);

  const handleOwnerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setSuccessMsg(null);
    if (!ownerPassword) {
      setError('Enter your owner password.');
      return;
    }
    if (needsSetup) {
      if (ownerPassword.length < 6) {
        setError('Owner password must be at least 6 characters.');
        return;
      }
      if (ownerConfirm !== ownerPassword) {
        setError('Passwords do not match.');
        return;
      }
    }
    setBusy(true);
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: ownerPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Sign-in failed. Please try again.');
        return;
      }
      if (typeof data.token === 'string') {
        onOwnerAuthenticated(data.token);
        onClose();
      }
    } catch {
      setError('Could not reach the game server. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleGiftSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setSuccessMsg(null);
    const trimmed = giftCode.trim().toUpperCase();
    if (!trimmed) {
      setError('Paste or type your gift code first.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/gifts/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: trimmed, playerName: defaultPlayerName || 'Player' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Could not redeem that gift code.');
        return;
      }
      const bonus = typeof data.bonusCoins === 'number' ? data.bonusCoins : 0;
      const giftLabel = typeof data.label === 'string' ? data.label : 'Gift';
      onGiftRedeemed(bonus, giftLabel);
      setSuccessMsg(
        `Special fighter unlocked!${bonus > 0 ? ` +${bonus.toLocaleString()} bonus coins added.` : ''}`
      );
      setGiftCode('');
      window.setTimeout(() => onClose(), 1300);
    } catch {
      setError('Could not reach the game server. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleCloudSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setSuccessMsg(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Enter both your email and password.');
      return;
    }
    if (authMode === 'signup' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      if (authMode === 'signin') {
        const user = await signInWithEmail(trimmedEmail, password);
        onSuccess(user.displayName ?? undefined);
      } else {
        const user = await signUpWithEmail(trimmedEmail, password, name);
        onSuccess(user.displayName || name.trim() || undefined);
      }
      onClose();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const { user } = await signInWithGoogle();
      if (user) {
        onSuccess(user.displayName ?? undefined);
        onClose();
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/82 p-3 sm:p-5 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/90 px-5 py-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold leading-none text-white">
              {tab === 'owner'
                ? needsSetup
                  ? 'Set Owner Password'
                  : 'Owner Sign In'
                : tab === 'gift'
                ? 'Redeem Gift Code'
                : authMode === 'signin'
                ? 'Cloud Account'
                : 'Create Account'}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {tab === 'owner'
                ? 'Unlock ADMIN, #1 Ranked, and the Gift Admin panel.'
                : tab === 'gift'
                ? 'Enter a reward code to unlock your gift.'
                : 'Sign in to sync saves and appear on the leaderboard.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in"
            className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Tab Switcher */}
          <div className={`grid gap-1 rounded-lg bg-slate-950 p-1 ${showOwnerTab ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {showOwnerTab && (
              <button
                type="button"
                onClick={() => {
                  setTab('owner');
                  setError(null);
                  setSuccessMsg(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-bold transition-colors cursor-pointer ${
                  tab === 'owner' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Crown className="h-3.5 w-3.5" />
                Owner
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setTab('gift');
                setError(null);
                setSuccessMsg(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-bold transition-colors cursor-pointer ${
                tab === 'gift' ? 'bg-emerald-400 text-slate-950' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Gift className="h-3.5 w-3.5" />
              Gift Code
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('account');
                setError(null);
                setSuccessMsg(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-bold transition-colors cursor-pointer ${
                tab === 'account' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Mail className="h-3.5 w-3.5" />
              Account
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/60 px-3.5 py-2.5 text-xs font-medium text-rose-200">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-3.5 py-2.5 text-xs font-bold text-emerald-200">
              {successMsg}
            </div>
          )}

          {/* Tab 1: Owner Password (First-run setup or login) */}
          {tab === 'owner' && (
            <form onSubmit={(e) => void handleOwnerSubmit(e)} className="space-y-3">
              {needsSetup && (
                <div className="rounded-lg border border-amber-500/35 bg-amber-950/35 px-3.5 py-2.5 text-xs text-amber-100">
                  First-time setup: choose your owner password now. Once saved, it stays locked to you and can also be overridden with <span className="font-mono font-bold">ADMIN_PASSCODE</span> in server settings.
                </div>
              )}
              <div>
                <label htmlFor="owner-password" className="mb-1 block text-xs font-semibold text-slate-300">
                  {needsSetup ? 'Choose Owner Password' : 'Owner Password'}
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="owner-password"
                    type="password"
                    required
                    autoComplete={needsSetup ? 'new-password' : 'current-password'}
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    placeholder={needsSetup ? 'Enter your chosen password' : 'Enter owner password'}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>
              {needsSetup && (
                <div>
                  <label htmlFor="owner-password-confirm" className="mb-1 block text-xs font-semibold text-slate-300">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      id="owner-password-confirm"
                      type="password"
                      required
                      autoComplete="new-password"
                      value={ownerConfirm}
                      onChange={(e) => setOwnerConfirm(e.target.value)}
                      placeholder="Type the password again"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>
              )}
              <button
                type="submit"
                disabled={busy || needsSetup === null}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-400 py-2.5 text-sm font-black text-slate-950 transition-colors hover:bg-amber-300 disabled:opacity-60 cursor-pointer"
              >
                <Crown className="h-4 w-4" />
                {busy
                  ? 'Checking...'
                  : needsSetup
                  ? 'Save Password & Sign In'
                  : 'Sign In as Owner'}
              </button>
            </form>
          )}

          {/* Tab 2: Redeem Gift Code */}
          {tab === 'gift' && (
            <form onSubmit={(e) => void handleGiftSubmit(e)} className="space-y-3">
              <div>
                <label htmlFor="gift-code-input" className="mb-1 block text-xs font-semibold text-slate-300">
                  Gift Code
                </label>
                <div className="relative">
                  <Gift className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="gift-code-input"
                    type="text"
                    required
                    value={giftCode}
                    onChange={(e) => setGiftCode(e.target.value.toUpperCase())}
                    maxLength={24}
                    placeholder="Enter your code"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-3 font-mono text-sm uppercase tracking-wider text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-400 py-2.5 text-sm font-black text-slate-950 transition-colors hover:bg-emerald-300 disabled:opacity-60 cursor-pointer"
              >
                <Gift className="h-4 w-4" />
                {busy ? 'Redeeming...' : 'Redeem Code'}
              </button>
            </form>
          )}

          {/* Tab 3: Firebase Cloud Account */}
          {tab === 'account' && (
            <>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-950/70 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signin');
                    setError(null);
                  }}
                  className={`rounded-md py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                    authMode === 'signin' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setError(null);
                  }}
                  className={`rounded-md py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                    authMode === 'signup' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={(e) => void handleCloudSubmit(e)} className="space-y-3">
                {authMode === 'signup' && (
                  <div>
                    <label htmlFor="auth-display-name" className="mb-1 block text-xs font-semibold text-slate-300">
                      Fighter Name
                    </label>
                    <div className="relative">
                      <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        id="auth-display-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        maxLength={24}
                        placeholder="Sorcerer"
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="mb-1 block text-xs font-semibold text-slate-300">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-password" className="mb-1 block text-xs font-semibold text-slate-300">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={6}
                      autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={authMode === 'signin' ? 'Your password' : 'At least 6 characters'}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-60 cursor-pointer"
                >
                  {authMode === 'signin' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                  {busy ? 'Please wait...' : authMode === 'signin' ? 'Sign In' : 'Create Account'}
                </button>
              </form>

              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <div className="h-px flex-1 bg-slate-800" />
                <span>or</span>
                <div className="h-px flex-1 bg-slate-800" />
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGoogle()}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-950 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
              >
                Continue with Google
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
