import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { CustomCharacterDef, normalizeCustomCharacter } from './customStore';
import { getActiveTitle, PlayerProgressStats } from './progression';

export interface LeaderboardRow {
  id: string;
  displayName: string;
  winsCount: number;
  bestCombo: number;
  bestStreak: number;
  bossRushBestWave: number;
  bossRushClears: number;
  activeTitleLabel: string;
  activeTitleColor: string;
  favoriteFighterId: string;
}

const SAFE_ID_RE = /^[a-zA-Z0-9_\-]+$/;
const SAFE_HEX_RE = /^#[0-9a-fA-F]{6}$/;

function cleanId(raw: string, fallback = 'gojo'): string {
  const s = String(raw || '').replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 32);
  return s && SAFE_ID_RE.test(s) ? s : fallback;
}

function cleanName(raw: string, fallback = 'Sorcerer'): string {
  const s = String(raw || '').trim().slice(0, 24);
  return s || fallback;
}

function clampNum(v: number, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function formatAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : 'this site';
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not turned on yet. Open Firebase Console → Authentication → Sign-in method → Email/Password → Enable.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Wrong email or password. Double-check your details or switch to Create Account.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with that email already exists. Switch to Sign In instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Password needs to be at least 6 characters long.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many tries. Wait a minute and try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    return `Sign-in is blocked on "${host}". Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/popup-blocked') {
    return 'Google popup was blocked by your browser. Use the Email & Password form right here instead!';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google popup was closed before finishing. Try the Email & Password form instead.';
  }
  if (code === 'auth/operation-not-supported-in-this-environment') {
    return 'This preview blocks Google popups. Use the Email & Password form right here instead!';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error during sign-in. Check your connection and try again.';
  }
  return 'Sign-in could not finish. Try the Email & Password form or check your Firebase Console Auth settings.';
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const res = await signInWithEmailAndPassword(auth, email.trim(), password);
  return res.user;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string
): Promise<User> {
  const res = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const clean = (displayName || '').trim().slice(0, 24);
  if (clean) {
    try {
      await updateProfile(res.user, { displayName: clean });
    } catch {
      // ignore display name update error
    }
  }
  return res.user;
}

export async function signInWithGoogle(): Promise<{ user: User | null }> {
  const result = await signInWithPopup(auth, googleProvider);
  return { user: result.user ?? null };
}

export async function resolveRedirectSignIn(): Promise<User | null> {
  try {
    const res = await getRedirectResult(auth);
    return res?.user ?? null;
  } catch {
    return null;
  }
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

/** Merge local stats with cloud save (always keeping the best progress) and sync leaderboard entry. */
export async function syncProgressOnSignIn(
  user: User,
  localStats: PlayerProgressStats,
  localFighters: CustomCharacterDef[],
  displayName: string,
  favoriteFighterId: string
): Promise<{ stats: PlayerProgressStats; customFighters: CustomCharacterDef[] }> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  let mergedStats: PlayerProgressStats = { ...localStats };
  let existsOnCloud = false;

  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      existsOnCloud = true;
      const d = snap.data();
      mergedStats = {
        bestCombo: Math.max(localStats.bestCombo, clampNum(d.bestCombo, 0, 10000)),
        winsCount: Math.max(localStats.winsCount, clampNum(d.winsCount, 0, 1000000)),
        winStreak: Math.max(localStats.winStreak, clampNum(d.winStreak, 0, 100000)),
        bestStreak: Math.max(localStats.bestStreak, clampNum(d.bestStreak, 0, 100000)),
        bossRushBestWave: Math.max(localStats.bossRushBestWave, clampNum(d.bossRushBestWave, 0, 8)),
        bossRushClears: Math.max(localStats.bossRushClears, clampNum(d.bossRushClears, 0, 10000)),
        activeTitleId:
          typeof d.activeTitleId === 'string' && d.activeTitleId
            ? d.activeTitleId
            : localStats.activeTitleId || 'rookie',
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  await saveProgressToCloud(user, mergedStats, displayName, favoriteFighterId, !existsOnCloud);

  // Sync custom fighters subcollection (bounded to 30)
  const fightersPath = `users/${uid}/customFighters`;
  const mergedMap = new Map<string, CustomCharacterDef>();
  for (const lf of localFighters) mergedMap.set(cleanId(lf.id, `cf-${Date.now()}`), lf);

  try {
    const q = query(
      collection(db, fightersPath),
      where('ownerId', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const data = d.data();
      if (data?.fighterData && typeof data.fighterData === 'object') {
        const normalized = normalizeCustomCharacter(data.fighterData as CustomCharacterDef);
        if (!mergedMap.has(d.id)) {
          mergedMap.set(d.id, normalized);
        }
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, fightersPath);
  }

  // Push any local custom fighters missing in cloud (best effort capped at 10)
  const toPush = localFighters.slice(0, 10);
  for (const lf of toPush) {
    await saveCustomFighterToCloud(user, lf);
  }

  return {
    stats: mergedStats,
    customFighters: Array.from(mergedMap.values()).slice(0, 30),
  };
}

export async function saveProgressToCloud(
  user: User,
  stats: PlayerProgressStats,
  displayName: string,
  favoriteFighterId: string,
  forceCreate = false
): Promise<void> {
  if (!user.emailVerified) return;
  const uid = user.uid;
  const safeName = cleanName(displayName, cleanName(user.displayName || 'Sorcerer'));
  const activeTitle = getActiveTitle(stats);
  const safeTitleId = cleanId(activeTitle.id, 'rookie');
  const safeFav = cleanId(favoriteFighterId, 'gojo');
  const safeColor = SAFE_HEX_RE.test(activeTitle.color) ? activeTitle.color : '#38bdf8';

  const userRef = doc(db, 'users', uid);
  const userPath = `users/${uid}`;

  const saveFields = {
    displayName: safeName,
    bestCombo: clampNum(stats.bestCombo, 0, 10000),
    winsCount: clampNum(stats.winsCount, 0, 1000000),
    winStreak: clampNum(stats.winStreak, 0, 100000),
    bestStreak: clampNum(stats.bestStreak, 0, 100000),
    bossRushBestWave: clampNum(stats.bossRushBestWave, 0, 8),
    bossRushClears: clampNum(stats.bossRushClears, 0, 10000),
    activeTitleId: safeTitleId,
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = forceCreate ? null : await getDoc(userRef);
    if (!existing || !existing.exists()) {
      await setDoc(userRef, {
        ownerId: uid,
        ...saveFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, saveFields);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }

  // Update public PII-free leaderboard row
  const lbRef = doc(db, 'leaderboard', uid);
  const lbPath = `leaderboard/${uid}`;
  const lbFields = {
    displayName: safeName,
    winsCount: saveFields.winsCount,
    bestCombo: saveFields.bestCombo,
    bestStreak: saveFields.bestStreak,
    bossRushBestWave: saveFields.bossRushBestWave,
    bossRushClears: saveFields.bossRushClears,
    activeTitleLabel: activeTitle.label.slice(0, 36),
    activeTitleColor: safeColor,
    favoriteFighterId: safeFav,
    updatedAt: serverTimestamp(),
  };

  try {
    const existingLb = await getDoc(lbRef);
    if (!existingLb.exists()) {
      await setDoc(lbRef, {
        ownerId: uid,
        ...lbFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(lbRef, lbFields);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, lbPath);
  }
}

export async function saveCustomFighterToCloud(
  user: User,
  def: CustomCharacterDef
): Promise<void> {
  if (!user.emailVerified) return;
  const uid = user.uid;
  const fid = cleanId(def.id, `cf-${Date.now()}`);
  const path = `users/${uid}/customFighters/${fid}`;
  const ref = doc(db, 'users', uid, 'customFighters', fid);
  const safeName = String(def.name || 'Custom Fighter').trim().slice(0, 40) || 'Custom Fighter';

  // Ensure plain JSON-safe map for Firestore without exceeding 40 top-level keys
  const plainData = JSON.parse(JSON.stringify(def)) as Record<string, unknown>;

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        name: safeName,
        fighterData: plainData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: safeName,
        fighterData: plainData,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCustomFighterFromCloud(
  user: User,
  fighterId: string
): Promise<void> {
  if (!user.emailVerified) return;
  const uid = user.uid;
  const fid = cleanId(fighterId, '');
  if (!fid) return;
  const path = `users/${uid}/customFighters/${fid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'customFighters', fid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchLeaderboard(
  sortBy: 'winsCount' | 'bestCombo' | 'bossRushClears'
): Promise<LeaderboardRow[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('winsCount', '>=', 0),
      where('bestCombo', '>=', 0),
      orderBy(sortBy, 'desc'),
      orderBy(documentId(), 'asc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        displayName: String(data.displayName || 'Sorcerer'),
        winsCount: Number(data.winsCount) || 0,
        bestCombo: Number(data.bestCombo) || 0,
        bestStreak: Number(data.bestStreak) || 0,
        bossRushBestWave: Number(data.bossRushBestWave) || 0,
        bossRushClears: Number(data.bossRushClears) || 0,
        activeTitleLabel: String(data.activeTitleLabel || 'Grade 4 Rookie'),
        activeTitleColor: String(data.activeTitleColor || '#38bdf8'),
        favoriteFighterId: String(data.favoriteFighterId || 'gojo'),
      };
    });
  } catch {
    // Graceful fallback if composite index is still building — simple single-field orderBy
    try {
      const q = query(
        collection(db, path),
        where('winsCount', '>=', 0),
        where('bestCombo', '>=', 0),
        limit(50)
      );
      const snap = await getDocs(q);
      const rows = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          displayName: String(data.displayName || 'Sorcerer'),
          winsCount: Number(data.winsCount) || 0,
          bestCombo: Number(data.bestCombo) || 0,
          bestStreak: Number(data.bestStreak) || 0,
          bossRushBestWave: Number(data.bossRushBestWave) || 0,
          bossRushClears: Number(data.bossRushClears) || 0,
          activeTitleLabel: String(data.activeTitleLabel || 'Grade 4 Rookie'),
          activeTitleColor: String(data.activeTitleColor || '#38bdf8'),
          favoriteFighterId: String(data.favoriteFighterId || 'gojo'),
        };
      });
      return rows.sort((a, b) => b[sortBy] - a[sortBy]).slice(0, 25);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  }
}
