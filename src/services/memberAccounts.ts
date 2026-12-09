import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type {
  AuditAction,
  BandMemberSlot,
  CanonicalMemberId,
  MemberAccountDoc,
  MemberAccountSwitches,
  MemberStatus,
  PlanTier,
  UserRole,
} from '../types';

export const CASHTAG_REGEX = /^(\$[a-zA-Z0-9_]{1,24})?$/;
export const WALLET_REGEX = /^(0x[a-fA-F0-9]{40})?$/;
export const PHOTO_URL_REGEX = /^(\/src\/assets\/images\/[a-zA-Z0-9_.-]+|https:\/\/[a-zA-Z0-9.-]+\/.*)$/;

export const BAND_ID_TO_SLOT: Record<string, CanonicalMemberId> = {
  'maya-chen': 'maya',
  'marcus-vance': 'marcus',
  'elena-rostova': 'elena',
  'devon-brooks': 'devon',
  maya: 'maya',
  marcus: 'marcus',
  elena: 'elena',
  devon: 'devon',
};

export const SLOT_TO_BAND_ID: Record<CanonicalMemberId, string> = {
  maya: 'maya-chen',
  marcus: 'marcus-vance',
  elena: 'elena-rostova',
  devon: 'devon-brooks',
};

export const DEFAULT_ACCOUNT_SWITCHES: MemberAccountSwitches = {
  publicProfileEnabled: false,
  cashAppPayoutsEnabled: false,
  web3PayoutsEnabled: false,
  collabAlertsEnabled: false,
  twoStepApprovalEnabled: false,
  sharronEnabled: false,
  sharronBookGigsEnabled: false,
  sharronSendEpkEnabled: false,
  sharronOutreachEnabled: false,
};

function sanitizeDeviceId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned.length >= 3 ? cleaned : 'DEV-BANDLINKZ';
}

function makeSafeLogId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `log_${Date.now()}_${rand}`;
}

export function isBootstrappedAdminEmail(email: string | null | undefined, verified: boolean): boolean {
  return verified && email === BOOTSTRAP_ADMIN_EMAIL;
}

export function getAccountSwitches(account: MemberAccountDoc | null): MemberAccountSwitches {
  if (!account) return { ...DEFAULT_ACCOUNT_SWITCHES };
  return {
    publicProfileEnabled: Boolean(account.publicProfileEnabled),
    cashAppPayoutsEnabled: Boolean(account.cashAppPayoutsEnabled),
    web3PayoutsEnabled: Boolean(account.web3PayoutsEnabled),
    collabAlertsEnabled: Boolean(account.collabAlertsEnabled),
    twoStepApprovalEnabled: Boolean(account.twoStepApprovalEnabled),
    sharronEnabled: Boolean(account.sharronEnabled),
    sharronBookGigsEnabled: Boolean(account.sharronBookGigsEnabled),
    sharronSendEpkEnabled: Boolean(account.sharronSendEpkEnabled),
    sharronOutreachEnabled: Boolean(account.sharronOutreachEnabled),
  };
}

export async function appendMemberAuditLog(
  targetUid: string,
  actorUid: string,
  action: AuditAction,
  summary: string,
  deviceId: string,
): Promise<void> {
  const logId = makeSafeLogId();
  const path = `memberAccounts/${targetUid}/auditLogs/${logId}`;
  const trimmedSummary = summary.trim().slice(0, 160);
  const safeSummary = trimmedSummary.length >= 3 ? trimmedSummary : 'Account security event';

  try {
    await setDoc(doc(db, 'memberAccounts', targetUid, 'auditLogs', logId), {
      uid: targetUid,
      actorUid,
      action,
      summary: safeSummary,
      deviceId: sanitizeDeviceId(deviceId),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function ensureMemberAccount(user: User, deviceId: string): Promise<MemberAccountDoc> {
  const path = `memberAccounts/${user.uid}`;
  const ref = doc(db, 'memberAccounts', user.uid);
  const safeDeviceId = sanitizeDeviceId(deviceId);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as MemberAccountDoc;
      if (data.status !== 'suspended') {
        await appendMemberAuditLog(
          user.uid,
          user.uid,
          'SIGN_IN',
          `Verified Google sign-in (${user.email ?? 'verified account'})`,
          safeDeviceId,
        );
      }
      return data;
    }

    const email = (user.email ?? '').trim().slice(0, 254);
    const isAdminBootstrap = isBootstrappedAdminEmail(user.email, user.emailVerified);

    // Every new member account starts completely clean: no placeholder text and all switches OFF.
    const newAccount: MemberAccountDoc = {
      uid: user.uid,
      email,
      displayName: '',
      bandMemberId: 'unassigned',
      role: isAdminBootstrap ? 'Band Admin' : 'Band Member',
      status: isAdminBootstrap ? 'active' : 'pending',
      cashtag: '',
      payoutWallet: '',
      deviceId: safeDeviceId,
      walletVerified: false,
      publicProfileEnabled: false,
      cashAppPayoutsEnabled: false,
      web3PayoutsEnabled: false,
      collabAlertsEnabled: false,
      twoStepApprovalEnabled: false,
      sharronEnabled: false,
      sharronBookGigsEnabled: false,
      sharronSendEpkEnabled: false,
      sharronOutreachEnabled: false,
      gettingStartedCompleted: false,
      planTier: 'free',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, newAccount);

    await appendMemberAuditLog(
      user.uid,
      user.uid,
      'SIGN_IN',
      isAdminBootstrap
        ? 'Band Admin account created with all optional features off'
        : 'Member account created with all optional features off',
      safeDeviceId,
    );

    return newAccount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateOwnMemberAccount(
  uid: string,
  updates: {
    displayName: string;
    cashtag: string;
    payoutWallet: string;
    deviceId: string;
    walletVerified: boolean;
    switches: MemberAccountSwitches;
  },
  auditAction: 'PROFILE_UPDATE' | 'WALLET_LINKED' = 'PROFILE_UPDATE',
  auditSummary?: string,
): Promise<void> {
  const path = `memberAccounts/${uid}`;
  const cleanName = updates.displayName.trim().slice(0, 80);
  const cleanCashtag = updates.cashtag.trim();
  const cleanWallet = updates.payoutWallet.trim();
  const safeDeviceId = sanitizeDeviceId(updates.deviceId);

  if (!CASHTAG_REGEX.test(cleanCashtag)) {
    throw new Error('Cash App handle must start with $ followed by 1-24 letters, numbers, or underscores.');
  }
  if (!WALLET_REGEX.test(cleanWallet)) {
    throw new Error('Payout wallet must be empty or a valid 42-character 0x Ethereum address.');
  }

  try {
    await updateDoc(doc(db, 'memberAccounts', uid), {
      displayName: cleanName,
      cashtag: cleanCashtag,
      payoutWallet: cleanWallet,
      deviceId: safeDeviceId,
      walletVerified: updates.walletVerified,
      publicProfileEnabled: Boolean(updates.switches.publicProfileEnabled),
      cashAppPayoutsEnabled: Boolean(updates.switches.cashAppPayoutsEnabled),
      web3PayoutsEnabled: Boolean(updates.switches.web3PayoutsEnabled),
      collabAlertsEnabled: Boolean(updates.switches.collabAlertsEnabled),
      twoStepApprovalEnabled: Boolean(updates.switches.twoStepApprovalEnabled),
      sharronEnabled: Boolean(updates.switches.sharronEnabled),
      sharronBookGigsEnabled: Boolean(updates.switches.sharronBookGigsEnabled),
      sharronSendEpkEnabled: Boolean(updates.switches.sharronSendEpkEnabled),
      sharronOutreachEnabled: Boolean(updates.switches.sharronOutreachEnabled),
      updatedAt: serverTimestamp(),
    });

    await appendMemberAuditLog(
      uid,
      uid,
      auditAction,
      auditSummary ?? 'Updated member account settings',
      safeDeviceId,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMemberAccountSwitch(
  uid: string,
  switchKey: keyof MemberAccountSwitches,
  value: boolean,
  deviceId: string,
): Promise<void> {
  const path = `memberAccounts/${uid}`;
  const safeDeviceId = sanitizeDeviceId(deviceId);

  try {
    await updateDoc(doc(db, 'memberAccounts', uid), {
      [switchKey]: value,
      updatedAt: serverTimestamp(),
    });

    await appendMemberAuditLog(
      uid,
      uid,
      'PROFILE_UPDATE',
      `Set ${switchKey} to ${value ? 'ON' : 'OFF'}`,
      safeDeviceId,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markGettingStartedCompleted(uid: string): Promise<void> {
  const path = `memberAccounts/${uid}`;
  try {
    await updateDoc(doc(db, 'memberAccounts', uid), {
      gettingStartedCompleted: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMemberPlanTier(
  uid: string,
  planTier: PlanTier,
  deviceId: string,
): Promise<void> {
  const path = `memberAccounts/${uid}`;
  const safeDeviceId = sanitizeDeviceId(deviceId);
  try {
    await updateDoc(doc(db, 'memberAccounts', uid), {
      planTier,
      updatedAt: serverTimestamp(),
    });

    await appendMemberAuditLog(
      uid,
      uid,
      'PROFILE_UPDATE',
      `Switched Bandlinkz plan to ${planTier === 'pro' ? 'Pro ($19/mo)' : 'Free ($0/mo)'}`,
      safeDeviceId,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateMemberAccount(
  targetUid: string,
  targetEmail: string,
  actorUid: string,
  updates: {
    role: UserRole;
    status: MemberStatus;
    bandMemberId: BandMemberSlot;
  },
  deviceId: string,
): Promise<void> {
  const path = `memberAccounts/${targetUid}`;
  const safeDeviceId = sanitizeDeviceId(deviceId);

  try {
    await updateDoc(doc(db, 'memberAccounts', targetUid), {
      role: updates.role,
      status: updates.status,
      bandMemberId: updates.bandMemberId,
      updatedAt: serverTimestamp(),
    });

    if (targetUid !== actorUid) {
      const adminRef = doc(db, 'admins', targetUid);
      if (updates.role === 'Band Admin' && updates.status === 'active') {
        const existingAdmin = await getDoc(adminRef);
        if (!existingAdmin.exists()) {
          await setDoc(adminRef, {
            uid: targetUid,
            email: targetEmail,
            grantedBy: actorUid,
            createdAt: serverTimestamp(),
          });
        }
      } else {
        const existingAdmin = await getDoc(adminRef);
        if (existingAdmin.exists()) {
          await deleteDoc(adminRef);
        }
      }
    }

    await appendMemberAuditLog(
      targetUid,
      actorUid,
      'ROLE_UPDATED',
      `Admin set role=${updates.role}, status=${updates.status}, slot=${updates.bandMemberId}`,
      safeDeviceId,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveMemberPublicProfile(
  memberId: CanonicalMemberId,
  actorUid: string,
  profile: {
    name: string;
    position: string;
    bio: string;
    quote: string;
    photoUrl: string;
    equipmentSummary: string[];
  },
  deviceId: string,
): Promise<void> {
  const path = `memberProfiles/${memberId}`;
  const cleanName = profile.name.trim().slice(0, 80);
  const cleanPosition = profile.position.trim().slice(0, 80);
  const cleanBio = profile.bio.trim().slice(0, 600);
  const cleanQuote = profile.quote.trim().slice(0, 240);
  const cleanPhotoUrl = profile.photoUrl.trim().slice(0, 300);
  const cleanEquipment = profile.equipmentSummary
    .map((item) => item.trim().slice(0, 100))
    .filter((item) => item.length > 0)
    .slice(0, 16);

  if (cleanName.length < 1 || cleanPosition.length < 1) {
    throw new Error('Stage name and band position are required.');
  }
  if (cleanBio.length < 10) {
    throw new Error('Personal bio must be at least 10 characters.');
  }
  if (cleanQuote.length < 2) {
    throw new Error('Featured quote must be at least 2 characters.');
  }
  if (!PHOTO_URL_REGEX.test(cleanPhotoUrl)) {
    throw new Error('Photo URL must be a valid local asset path or HTTPS image URL.');
  }

  const ref = doc(db, 'memberProfiles', memberId);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        name: cleanName,
        position: cleanPosition,
        bio: cleanBio,
        quote: cleanQuote,
        photoUrl: cleanPhotoUrl,
        equipmentSummary: cleanEquipment,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        memberId,
        name: cleanName,
        position: cleanPosition,
        bio: cleanBio,
        quote: cleanQuote,
        photoUrl: cleanPhotoUrl,
        equipmentSummary: cleanEquipment,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
    }

    await appendMemberAuditLog(
      actorUid,
      actorUid,
      'RIG_UPDATED',
      `Published public profile update for ${cleanName}`,
      sanitizeDeviceId(deviceId),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function memberProfilesCollection() {
  return collection(db, 'memberProfiles');
}
