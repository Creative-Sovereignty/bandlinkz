import { doc, getDoc, increment, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  createEmptyMonthlyUsage,
  getCurrentMonthKey,
  type AiMonthlyUsage,
  type AiUsageBucket,
} from '../utils/aiQuotas';
import { safeGetStorage, safeSetStorage } from '../utils/crypto';

function guestStorageKey(monthKey: string): string {
  return `bandlinkz_ai_usage_${monthKey}`;
}

export function readGuestMonthlyUsage(monthKey = getCurrentMonthKey()): AiMonthlyUsage {
  const stored = safeGetStorage<Partial<AiMonthlyUsage> | null>(guestStorageKey(monthKey), null);
  if (!stored || stored.monthKey !== monthKey) {
    return createEmptyMonthlyUsage(monthKey);
  }
  return {
    monthKey,
    textCalls: Math.max(0, Math.floor(Number(stored.textCalls) || 0)),
    themeRedesigns: Math.max(0, Math.floor(Number(stored.themeRedesigns) || 0)),
    hdVoiceCalls: Math.max(0, Math.floor(Number(stored.hdVoiceCalls) || 0)),
    transcribeCalls: Math.max(0, Math.floor(Number(stored.transcribeCalls) || 0)),
  };
}

export function incrementGuestMonthlyUsage(
  bucket: AiUsageBucket,
  monthKey = getCurrentMonthKey(),
): AiMonthlyUsage {
  const current = readGuestMonthlyUsage(monthKey);
  const next: AiMonthlyUsage = {
    ...current,
    [bucket]: current[bucket] + 1,
  };
  safeSetStorage(guestStorageKey(monthKey), next);
  return next;
}

export async function recordAccountMonthlyUsage(
  uid: string,
  bucket: AiUsageBucket,
  monthKey = getCurrentMonthKey(),
): Promise<void> {
  const path = `memberAccounts/${uid}/aiUsage/${monthKey}`;
  const ref = doc(db, 'memberAccounts', uid, 'aiUsage', monthKey);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        [bucket]: increment(1),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        monthKey,
        uid,
        textCalls: bucket === 'textCalls' ? 1 : 0,
        themeRedesigns: bucket === 'themeRedesigns' ? 1 : 0,
        hdVoiceCalls: bucket === 'hdVoiceCalls' ? 1 : 0,
        transcribeCalls: bucket === 'transcribeCalls' ? 1 : 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
