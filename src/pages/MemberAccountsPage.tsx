import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  HelpCircle,
  KeyRound,
  Lock,
  LogOut,
  Power,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  BandMember,
  BandMemberSlot,
  CanonicalMemberId,
  MemberAccountDoc,
  MemberAccountSwitches,
  MemberPublicProfileDoc,
  MemberStatus,
  SecurityAuditLogDoc,
  UserRole,
} from '../types';
import {
  adminUpdateMemberAccount,
  BAND_ID_TO_SLOT,
  CASHTAG_REGEX,
  getAccountSwitches,
  saveMemberPublicProfile,
  updateMemberAccountSwitch,
  updateOwnMemberAccount,
  WALLET_REGEX,
} from '../services/memberAccounts';
import { generateCryptoHex, getDeviceFingerprint } from '../utils/crypto';
import { GoogleSignInButton } from '../components/GoogleSignInButton';

interface MemberAccountsPageProps {
  authReady: boolean;
  firebaseEmail: string | null;
  firebaseUid: string | null;
  emailVerified: boolean;
  memberAccount: MemberAccountDoc | null;
  isBootstrappedAdmin: boolean;
  adminAccountsList: MemberAccountDoc[];
  auditLogs: SecurityAuditLogDoc[];
  members: BandMember[];
  publicProfileOverrides: Record<string, MemberPublicProfileDoc>;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenGettingStarted: () => void;
  showToast: (msg: string) => void;
}

const LINEUP_SLOTS: { value: BandMemberSlot; label: string }[] = [
  { value: 'unassigned', label: 'Unassigned' },
  { value: 'maya', label: 'Lineup Slot 1' },
  { value: 'marcus', label: 'Lineup Slot 2' },
  { value: 'elena', label: 'Lineup Slot 3' },
  { value: 'devon', label: 'Lineup Slot 4' },
];

const CANONICAL_IDS: CanonicalMemberId[] = ['maya', 'marcus', 'elena', 'devon'];

const SWITCH_ITEMS: {
  key: keyof MemberAccountSwitches;
  label: string;
  description: string;
}[] = [
  {
    key: 'publicProfileEnabled',
    label: 'Public Profile Publishing',
    description: 'Unlock editing and publishing your stage bio and equipment rig.',
  },
  {
    key: 'cashAppPayoutsEnabled',
    label: 'Cash App Payouts',
    description: 'Enable storing a personal Cash App handle for band payouts.',
  },
  {
    key: 'web3PayoutsEnabled',
    label: 'Web3 Royalty Wallet',
    description: 'Enable linking and verifying an Ethereum 0x payout wallet.',
  },
  {
    key: 'collabAlertsEnabled',
    label: 'Collaboration Alerts',
    description: 'Receive notifications when new artist collaboration pitches arrive.',
  },
  {
    key: 'twoStepApprovalEnabled',
    label: 'Step-Up Passkey Approval',
    description: 'Require extra confirmation before authorizing sensitive actions.',
  },
  {
    key: 'sharronEnabled',
    label: 'Sharron AI Sign-In Briefings',
    description: 'Deliver fresh gig, EPK, and expansion opportunities from Sharron when you sign in.',
  },
  {
    key: 'sharronBookGigsEnabled',
    label: 'Sharron: Book Gigs & Venue Invoices',
    description: 'Permit Sharron to draft venue inquiries and queue gig guarantees upon your approval.',
  },
  {
    key: 'sharronSendEpkEnabled',
    label: 'Sharron: Prepare & Dispatch EPKs',
    description: 'Permit Sharron to stage press kit pitches for blogs, zines, and radio upon approval.',
  },
  {
    key: 'sharronOutreachEnabled',
    label: 'Sharron: Collabs, POD & SovranlyIP',
    description: 'Permit Sharron to coordinate collab outreach, merch workflows, and sovranlyIP.com handoffs.',
  },
];

function formatAuditAction(action: SecurityAuditLogDoc['action']): string {
  switch (action) {
    case 'SIGN_IN':
      return 'Sign-In';
    case 'PROFILE_UPDATE':
      return 'Account';
    case 'WALLET_LINKED':
      return 'Wallet';
    case 'STEP_UP_APPROVED':
      return 'Step-Up';
    case 'ROLE_UPDATED':
      return 'RBAC';
    case 'RIG_UPDATED':
      return 'Lineup Rig';
    case 'SHARRON_ACTION':
      return 'Sharron AI';
    default:
      return action;
  }
}

export function MemberAccountsPage({
  authReady,
  firebaseEmail,
  firebaseUid,
  emailVerified,
  memberAccount,
  isBootstrappedAdmin,
  adminAccountsList,
  auditLogs,
  members,
  publicProfileOverrides,
  onSignInGoogle,
  onSignOut,
  onOpenGettingStarted,
  showToast,
}: MemberAccountsPageProps) {
  const deviceId = useMemo(() => getDeviceFingerprint(), []);
  const [signingIn, setSigningIn] = useState(false);

  // Private account form state (always initialized empty until saved by member)
  const [displayName, setDisplayName] = useState('');
  const [cashtag, setCashtag] = useState('');
  const [payoutWallet, setPayoutWallet] = useState('');
  const [switches, setSwitches] = useState<MemberAccountSwitches>(() =>
    getAccountSwitches(memberAccount),
  );
  const [togglingKey, setTogglingKey] = useState<keyof MemberAccountSwitches | null>(null);
  const [savingAccount, setSavingAccount] = useState(false);
  const [verifyingWallet, setVerifyingWallet] = useState(false);

  // Public member profile & rig editor state (strictly empty unless saved in Firestore)
  const isAdmin = isBootstrappedAdmin || memberAccount?.role === 'Band Admin';
  const editableMemberIds: CanonicalMemberId[] = useMemo(() => {
    if (isAdmin) return CANONICAL_IDS;
    if (memberAccount?.status === 'active' && memberAccount.bandMemberId !== 'unassigned') {
      return [memberAccount.bandMemberId];
    }
    return [];
  }, [isAdmin, memberAccount]);

  const [selectedSlot, setSelectedSlot] = useState<CanonicalMemberId>('maya');
  const [stageName, setStageName] = useState('');
  const [position, setPosition] = useState('');
  const [bio, setBio] = useState('');
  const [quote, setQuote] = useState('');
  const [gearLines, setGearLines] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Admin roster draft edits keyed by uid
  const [rosterDrafts, setRosterDrafts] = useState<
    Record<string, { role: UserRole; status: MemberStatus; bandMemberId: BandMemberSlot }>
  >({});
  const [savingRosterUid, setSavingRosterUid] = useState<string | null>(null);

  // Sync private account inputs & toggles when memberAccount updates
  useEffect(() => {
    if (!memberAccount) return;
    setDisplayName(memberAccount.displayName ?? '');
    setCashtag(memberAccount.cashtag ?? '');
    setPayoutWallet(memberAccount.payoutWallet ?? '');
    setSwitches(getAccountSwitches(memberAccount));
  }, [memberAccount]);

  // Keep selectedSlot valid for non-admin active members
  useEffect(() => {
    if (editableMemberIds.length > 0 && !editableMemberIds.includes(selectedSlot)) {
      setSelectedSlot(editableMemberIds[0]);
    }
  }, [editableMemberIds, selectedSlot]);

  // Sync public profile editor ONLY from saved Firestore overrides — zero sample text placeholders
  useEffect(() => {
    const saved = publicProfileOverrides[selectedSlot];
    if (!saved) {
      setStageName('');
      setPosition('');
      setBio('');
      setQuote('');
      setGearLines('');
      return;
    }
    setStageName(saved.name);
    setPosition(saved.position);
    setBio(saved.bio);
    setQuote(saved.quote);
    setGearLines(saved.equipmentSummary.join('\n'));
  }, [selectedSlot, publicProfileOverrides]);

  // Sync admin roster drafts
  useEffect(() => {
    const next: Record<
      string,
      { role: UserRole; status: MemberStatus; bandMemberId: BandMemberSlot }
    > = {};
    for (const acc of adminAccountsList) {
      next[acc.uid] = {
        role: acc.role,
        status: acc.status,
        bandMemberId: acc.bandMemberId,
      };
    }
    setRosterDrafts(next);
  }, [adminAccountsList]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    try {
      await onSignInGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  const handleToggleSwitch = async (key: keyof MemberAccountSwitches) => {
    if (!memberAccount || !firebaseUid || memberAccount.status === 'suspended') return;
    const nextValue = !switches[key];
    setTogglingKey(key);
    setSwitches((prev) => ({ ...prev, [key]: nextValue }));
    try {
      await updateMemberAccountSwitch(firebaseUid, key, nextValue, deviceId);
      showToast(`${SWITCH_ITEMS.find((s) => s.key === key)?.label ?? key} turned ${nextValue ? 'ON' : 'OFF'}`);
    } catch (err) {
      setSwitches((prev) => ({ ...prev, [key]: !nextValue }));
      showToast(err instanceof Error ? err.message : 'Unable to update setting');
    } finally {
      setTogglingKey(null);
    }
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberAccount || !firebaseUid) return;

    const cleanName = displayName.trim();
    const cleanCashtag = switches.cashAppPayoutsEnabled ? cashtag.trim() : memberAccount.cashtag;
    const cleanWallet = switches.web3PayoutsEnabled
      ? payoutWallet.trim()
      : memberAccount.payoutWallet;

    if (cleanName.length > 80) {
      showToast('Display name must be 80 characters or fewer');
      return;
    }
    if (!CASHTAG_REGEX.test(cleanCashtag)) {
      showToast('Cash App handle must start with $ followed by letters, numbers, or underscores');
      return;
    }
    if (!WALLET_REGEX.test(cleanWallet)) {
      showToast('Payout wallet must be empty or a valid 42-character 0x Ethereum address');
      return;
    }

    setSavingAccount(true);
    try {
      const walletChanged = cleanWallet !== memberAccount.payoutWallet;
      await updateOwnMemberAccount(firebaseUid, {
        displayName: cleanName,
        cashtag: cleanCashtag,
        payoutWallet: cleanWallet,
        deviceId,
        walletVerified: walletChanged ? false : memberAccount.walletVerified,
        switches,
      });
      showToast('Member account saved');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save member account');
    } finally {
      setSavingAccount(false);
    }
  };

  const handleVerifyWeb3Wallet = async () => {
    if (!memberAccount || !firebaseUid || !switches.web3PayoutsEnabled) return;
    const eth = (
      window as unknown as {
        ethereum?: { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> };
      }
    ).ethereum;

    if (!eth) {
      showToast('No browser Ethereum wallet detected — enter a 0x address manually');
      return;
    }

    setVerifyingWallet(true);
    try {
      const accounts = (await eth.request({ method: 'eth_requestAccounts' })) as string[];
      const address = accounts?.[0];
      if (!address || !WALLET_REGEX.test(address)) {
        showToast('Could not read a valid 0x wallet address');
        return;
      }
      const nonce = generateCryptoHex(12);
      const message = `Bandlinkz Member Wallet Verification\nUID: ${firebaseUid}\nAddress: ${address}\nNonce: ${nonce}`;
      await eth.request({ method: 'personal_sign', params: [message, address] });

      await updateOwnMemberAccount(
        firebaseUid,
        {
          displayName: displayName.trim(),
          cashtag: cashtag.trim(),
          payoutWallet: address,
          deviceId,
          walletVerified: true,
          switches,
        },
        'WALLET_LINKED',
        `Verified EVM wallet ${address.slice(0, 6)}...${address.slice(-4)} via EIP-191`,
      );
      setPayoutWallet(address);
      showToast('Web3 payout wallet verified and saved');
    } catch {
      showToast('Wallet signature request was cancelled');
    } finally {
      setVerifyingWallet(false);
    }
  };

  const handleSavePublicProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUid || !switches.publicProfileEnabled) return;
    const targetMember = members.find((m) => BAND_ID_TO_SLOT[m.id] === selectedSlot);
    if (!targetMember) return;

    const cleanGear = gearLines
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .slice(0, 16);

    if (bio.trim().length < 10) {
      showToast('Personal bio must be at least 10 characters');
      return;
    }

    setSavingProfile(true);
    try {
      await saveMemberPublicProfile(
        selectedSlot,
        firebaseUid,
        {
          name: stageName,
          position,
          bio,
          quote,
          photoUrl: targetMember.photo,
          equipmentSummary: cleanGear,
        },
        deviceId,
      );
      showToast(`Published live Bandlinkz update for ${stageName.trim()}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to publish member profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveRosterMember = async (target: MemberAccountDoc) => {
    if (!firebaseUid) return;
    const draft = rosterDrafts[target.uid];
    if (!draft) return;

    if (target.uid === firebaseUid && (draft.role !== 'Band Admin' || draft.status !== 'active')) {
      showToast('You cannot demote or suspend your own Band Admin account');
      return;
    }

    setSavingRosterUid(target.uid);
    try {
      await adminUpdateMemberAccount(
        target.uid,
        target.email,
        firebaseUid,
        draft,
        deviceId,
      );
      showToast(`Updated access for ${target.displayName || target.email}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update member access');
    } finally {
      setSavingRosterUid(null);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-12 pb-28">
        <div className="p-8 bz-card bg-bz-surface border border-bz-border text-center space-y-2">
          <p className="text-xs font-mono text-bz-accent">Firebase Identity</p>
          <p className="font-display text-xl font-bold text-bz-text">
            Verifying member session...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-28 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-mono text-bz-accent">
            Firebase Auth · PII-Isolated Firestore · RBAC
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-bz-text">
            Secure Member Accounts
          </h1>
          <p className="text-sm sm:text-base text-bz-muted">
            Verified Google sign-in for band members and managers. Every new account starts with
            all optional features switched off and zero pre-filled text until you configure them.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenGettingStarted}
          className="min-h-[44px] px-4 py-2.5 bz-ctrl bg-bz-surface hover:bg-bz-btn-hover border border-bz-border-strong hover:border-bz-accent text-bz-text text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 self-start sm:self-end"
        >
          <HelpCircle className="w-4 h-4 text-bz-accent" />
          <span>Getting Started</span>
        </button>
      </div>

      {!firebaseUid || !memberAccount ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sign-In Card */}
          <section className="lg:col-span-7 p-6 sm:p-8 bz-card bg-bz-surface border border-bz-border space-y-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-bz-accent" />
                <h2 className="font-display text-xl font-bold text-bz-text">
                  Sign In to Band Member Portal
                </h2>
              </div>
              <p className="text-sm text-bz-muted leading-relaxed">
                Authenticate with your verified Google account. New accounts initialize cleanly
                with every optional feature turned off and start in pending review until a Band
                Admin activates access.
              </p>
            </div>

            <GoogleSignInButton
              label="Sign in with Google"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              fullWidth
            />

            <div className="pt-4 border-t border-bz-border flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-bz-muted">
              <span>Device fingerprint · {deviceId}</span>
              <span>OAuth2 PKCE · Verified Email Required</span>
            </div>
          </section>

          {/* Architecture Highlights */}
          <aside className="lg:col-span-5 p-6 bz-card bg-bz-surface border border-bz-border space-y-4">
            <h2 className="font-display text-lg font-bold text-bz-text">Default Account Posture</h2>
            <div className="space-y-4 text-xs text-bz-muted leading-relaxed">
              <div className="flex gap-3">
                <Power className="w-4 h-4 text-bz-accent shrink-0 mt-0.5" />
                <div>
                  <p className="text-bz-text font-semibold">Everything Starts OFF</p>
                  <p className="mt-0.5">
                    New accounts begin with blank fields and all payout, alert, and publishing
                    switches set to OFF until you opt in.
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <Lock className="w-4 h-4 text-bz-accent shrink-0 mt-0.5" />
                <div>
                  <p className="text-bz-text font-semibold">Split-Collection PII Isolation</p>
                  <p className="mt-0.5">
                    Verified emails, payout handles, and device IDs stay in private member records
                    readable only by you and Band Admins.
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <UserCheck className="w-4 h-4 text-bz-accent shrink-0 mt-0.5" />
                <div>
                  <p className="text-bz-text font-semibold">Least-Privilege RBAC</p>
                  <p className="mt-0.5">
                    Firestore security rules prevent self-promotion and restrict public bio edits
                    to active assigned members.
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <KeyRound className="w-4 h-4 text-bz-accent shrink-0 mt-0.5" />
                <div>
                  <p className="text-bz-text font-semibold">Immutable Audit Trail</p>
                  <p className="mt-0.5">
                    Sign-ins, setting switches, wallet verifications, and role updates write an
                    append-only timestamped record.
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Pending or Suspended Notice */}
          {memberAccount.status === 'pending' && (
            <div className="p-4 sm:p-5 bz-sub bg-bz-surface border border-bz-accent/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-bz-accent">
                  Account Pending Band Admin Approval
                </p>
                <p className="text-xs text-bz-text-sec">
                  Your private account is saved with all optional features off. Once a Band Admin
                  activates your account and assigns a lineup slot, you can publish public updates.
                </p>
              </div>
              <span className="text-xs font-mono text-bz-muted shrink-0">Status: pending</span>
            </div>
          )}

          {memberAccount.status === 'suspended' && (
            <div className="p-4 sm:p-5 bz-sub bg-bz-danger-bg border border-bz-danger-border space-y-1">
              <p className="text-sm font-semibold text-bz-danger">Account Suspended</p>
              <p className="text-xs text-bz-danger">
                Write access has been paused by a Band Admin. Contact your band manager to restore
                editing privileges.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Default-OFF Feature Switches + Private Account + Public Profile + Admin Roster */}
            <div className="lg:col-span-7 space-y-6">
              {/* 1. Feature Switches (All OFF for new accounts) */}
              <section className="p-6 bz-card bg-bz-surface border border-bz-border space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Power className="w-4 h-4 text-bz-accent" />
                    <h2 className="font-display text-lg font-bold text-bz-text">
                      Account Switches
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-bz-muted">All OFF on new account</span>
                </div>

                <div className="divide-y divide-bz-border">
                  {SWITCH_ITEMS.map((item) => {
                    const isOn = switches[item.key];
                    const busy = togglingKey === item.key;
                    return (
                      <div
                        key={item.key}
                        className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-bz-text">{item.label}</p>
                          <p className="text-xs text-bz-muted mt-0.5 leading-relaxed">
                            {item.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isOn}
                          disabled={busy || memberAccount.status === 'suspended'}
                          onClick={() => void handleToggleSwitch(item.key)}
                          className={`min-w-[74px] min-h-[38px] px-3 bz-ctrl font-mono text-xs font-bold border transition-colors shrink-0 disabled:opacity-50 ${
                            isOn
                              ? 'bg-bz-accent text-bz-accent-fg border-bz-accent'
                              : 'bg-bz-input text-bz-muted border-bz-border hover:border-bz-border-strong'
                          }`}
                        >
                          {busy ? '...' : isOn ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 2. Private Account & Payout Settings (Zero Placeholders) */}
              <form
                onSubmit={handleSaveAccount}
                className="p-6 bz-card bg-bz-surface border border-bz-border space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-bz-accent" />
                    <h2 className="font-display text-lg font-bold text-bz-text">
                      Private Account Details
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-bz-muted">Private · PII Isolated</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="member-display-name" className="text-xs text-bz-muted block">
                      Display Name
                    </label>
                    <input
                      id="member-display-name"
                      type="text"
                      maxLength={80}
                      disabled={memberAccount.status === 'suspended'}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 bz-ctrl bg-bz-input border border-bz-border text-sm text-bz-text focus:border-bz-accent focus:outline-none disabled:opacity-50"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="member-cashtag" className="text-xs text-bz-muted">
                        Cash App Handle
                      </label>
                      <span className="text-[11px] font-mono text-bz-muted">
                        {switches.cashAppPayoutsEnabled ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <input
                      id="member-cashtag"
                      type="text"
                      maxLength={32}
                      disabled={
                        !switches.cashAppPayoutsEnabled || memberAccount.status === 'suspended'
                      }
                      value={cashtag}
                      onChange={(e) => setCashtag(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 bz-ctrl bg-bz-input border border-bz-border font-mono text-sm text-bz-text focus:border-bz-accent focus:outline-none disabled:opacity-45"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="member-wallet" className="text-xs text-bz-muted">
                      Web3 Royalty Payout Wallet (42-char 0x address)
                    </label>
                    {memberAccount.walletVerified ? (
                      <span className="text-xs font-mono text-bz-accent inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        Verified
                      </span>
                    ) : (
                      <span className="text-[11px] font-mono text-bz-muted">
                        {switches.web3PayoutsEnabled ? 'ON' : 'OFF'}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      id="member-wallet"
                      type="text"
                      maxLength={64}
                      disabled={
                        !switches.web3PayoutsEnabled || memberAccount.status === 'suspended'
                      }
                      value={payoutWallet}
                      onChange={(e) => setPayoutWallet(e.target.value)}
                      className="flex-1 min-h-[44px] px-3.5 py-2 bz-ctrl bg-bz-input border border-bz-border font-mono text-xs text-bz-text focus:border-bz-accent focus:outline-none disabled:opacity-45"
                    />
                    <button
                      type="button"
                      onClick={() => void handleVerifyWeb3Wallet()}
                      disabled={
                        !switches.web3PayoutsEnabled ||
                        verifyingWallet ||
                        memberAccount.status === 'suspended'
                      }
                      className="min-h-[44px] px-4 py-2 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text-sec text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap disabled:opacity-45"
                    >
                      <Wallet className="w-4 h-4 text-bz-accent" />
                      <span>{verifyingWallet ? 'Signing...' : 'Verify Wallet'}</span>
                    </button>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between gap-3">
                  <p className="text-xs text-bz-muted">
                    Turn on Cash App or Web3 switches above to edit payout fields.
                  </p>
                  <button
                    type="submit"
                    disabled={savingAccount || memberAccount.status === 'suspended'}
                    className="min-h-[44px] px-5 py-2.5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-sm inline-flex items-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    <Save className="w-4 h-4" />
                    <span>{savingAccount ? 'Saving...' : 'Save Account'}</span>
                  </button>
                </div>
              </form>

              {/* 3. Public Band Profile & Equipment Rig Editor (Zero Pre-Filled Placeholders) */}
              <section className="p-6 bz-card bg-bz-surface border border-bz-border space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-bz-accent" />
                    <h2 className="font-display text-lg font-bold text-bz-text">
                      Public Bio & Equipment Rig Editor
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-bz-muted">
                    {switches.publicProfileEnabled ? 'Publishing ON' : 'Publishing OFF'}
                  </span>
                </div>

                {!switches.publicProfileEnabled ? (
                  <p className="text-xs text-bz-muted leading-relaxed p-4 bz-sub bg-bz-input border border-bz-border">
                    Public Profile Publishing is currently <strong className="text-bz-text-sec">OFF</strong>.
                    Toggle it ON in Account Switches above when you are ready to enter and publish
                    your own stage bio and equipment rig.
                  </p>
                ) : editableMemberIds.length === 0 ? (
                  <p className="text-xs text-bz-muted leading-relaxed p-4 bz-sub bg-bz-input border border-bz-border">
                    Your account must be <strong className="text-bz-text-sec">active</strong> and
                    linked to a band lineup slot by a Band Admin before publishing changes to public
                    member pages.
                  </p>
                ) : (
                  <form onSubmit={handleSavePublicProfile} className="space-y-4">
                    {editableMemberIds.length > 1 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {editableMemberIds.map((id, idx) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setSelectedSlot(id)}
                            className={`min-h-[40px] px-3 bz-ctrl text-xs font-semibold border transition-colors ${
                              selectedSlot === id
                                ? 'bg-bz-accent text-bz-accent-fg border-bz-accent'
                                : 'bg-bz-input text-bz-text-sec border-bz-border hover:border-bz-border-strong'
                            }`}
                          >
                            {publicProfileOverrides[id]?.name || `Slot ${idx + 1}`}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label htmlFor="pub-stage-name" className="text-xs text-bz-muted block">
                          Stage Name
                        </label>
                        <input
                          id="pub-stage-name"
                          type="text"
                          required
                          maxLength={80}
                          value={stageName}
                          onChange={(e) => setStageName(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2 bz-ctrl bg-bz-input border border-bz-border text-sm text-bz-text focus:border-bz-accent focus:outline-none"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor="pub-position" className="text-xs text-bz-muted block">
                          Position in Band
                        </label>
                        <input
                          id="pub-position"
                          type="text"
                          required
                          maxLength={80}
                          value={position}
                          onChange={(e) => setPosition(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2 bz-ctrl bg-bz-input border border-bz-border text-sm text-bz-text focus:border-bz-accent focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="pub-bio" className="text-xs text-bz-muted block">
                        Personal Bio (10–600 characters)
                      </label>
                      <textarea
                        id="pub-bio"
                        rows={3}
                        required
                        minLength={10}
                        maxLength={600}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        className="w-full px-3.5 py-2.5 bz-ctrl bg-bz-input border border-bz-border text-sm text-bz-text focus:border-bz-accent focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="pub-quote" className="text-xs text-bz-muted block">
                        Featured Quote
                      </label>
                      <input
                        id="pub-quote"
                        type="text"
                        required
                        minLength={2}
                        maxLength={240}
                        value={quote}
                        onChange={(e) => setQuote(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 py-2 bz-ctrl bg-bz-input border border-bz-border text-sm text-bz-text focus:border-bz-accent focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="pub-gear" className="text-xs text-bz-muted block">
                        Live & Studio Equipment List (one item per line, max 16)
                      </label>
                      <textarea
                        id="pub-gear"
                        rows={4}
                        value={gearLines}
                        onChange={(e) => setGearLines(e.target.value)}
                        className="w-full px-3.5 py-2.5 bz-ctrl bg-bz-input border border-bz-border font-mono text-xs text-bz-text-sec focus:border-bz-accent focus:outline-none"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="min-h-[44px] px-5 py-2.5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-sm inline-flex items-center gap-2 transition-colors disabled:opacity-50"
                      >
                        <Save className="w-4 h-4" />
                        <span>{savingProfile ? 'Publishing...' : 'Publish to Bandlinkz'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </section>

              {/* 4. Band Admin Roster & RBAC Approval Console */}
              {isBootstrappedAdmin && (
                <section className="p-6 bz-card bg-bz-surface border border-bz-border space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-bz-accent" />
                      <h2 className="font-display text-lg font-bold text-bz-text">
                        Band Admin Roster & Access Control
                      </h2>
                    </div>
                    <span className="text-xs font-mono text-bz-muted tabular-nums">
                      {adminAccountsList.length}{' '}
                      {adminAccountsList.length === 1 ? 'account' : 'accounts'}
                    </span>
                  </div>

                  {adminAccountsList.length === 0 ? (
                    <p className="text-xs text-bz-muted">
                      Registered member accounts will appear here in real time for approval and
                      lineup slot assignment.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {adminAccountsList.map((acc) => {
                        const draft = rosterDrafts[acc.uid] ?? {
                          role: acc.role,
                          status: acc.status,
                          bandMemberId: acc.bandMemberId,
                        };
                        const isSelf = acc.uid === firebaseUid;
                        return (
                          <div
                            key={acc.uid}
                            className="p-4 bz-sub bg-bz-input border border-bz-border space-y-3"
                          >
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <div>
                                <p className="text-sm font-semibold text-bz-text">
                                  {acc.displayName || 'Unnamed Account'} {isSelf ? '(You)' : ''}
                                </p>
                                <p className="text-xs font-mono text-bz-muted">{acc.email}</p>
                              </div>
                              <span
                                className={`text-xs font-mono ${
                                  acc.status === 'active'
                                    ? 'text-bz-accent'
                                    : acc.status === 'suspended'
                                      ? 'text-bz-danger'
                                      : 'text-bz-warn'
                                }`}
                              >
                                {acc.status} · {acc.role}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <select
                                aria-label={`Role for ${acc.email}`}
                                disabled={isSelf}
                                value={draft.role}
                                onChange={(e) =>
                                  setRosterDrafts((prev) => ({
                                    ...prev,
                                    [acc.uid]: { ...draft, role: e.target.value as UserRole },
                                  }))
                                }
                                className="min-h-[40px] px-2.5 bz-ctrl bg-bz-surface border border-bz-border text-xs text-bz-text focus:border-bz-accent focus:outline-none disabled:opacity-60"
                              >
                                <option value="Band Member">Band Member</option>
                                <option value="Tour Manager">Tour Manager</option>
                                <option value="Band Admin">Band Admin</option>
                              </select>

                              <select
                                aria-label={`Status for ${acc.email}`}
                                disabled={isSelf}
                                value={draft.status}
                                onChange={(e) =>
                                  setRosterDrafts((prev) => ({
                                    ...prev,
                                    [acc.uid]: { ...draft, status: e.target.value as MemberStatus },
                                  }))
                                }
                                className="min-h-[40px] px-2.5 bz-ctrl bg-bz-surface border border-bz-border text-xs text-bz-text focus:border-bz-accent focus:outline-none disabled:opacity-60"
                              >
                                <option value="pending">Pending</option>
                                <option value="active">Active</option>
                                <option value="suspended">Suspended</option>
                              </select>

                              <select
                                aria-label={`Band lineup slot for ${acc.email}`}
                                value={draft.bandMemberId}
                                onChange={(e) =>
                                  setRosterDrafts((prev) => ({
                                    ...prev,
                                    [acc.uid]: {
                                      ...draft,
                                      bandMemberId: e.target.value as BandMemberSlot,
                                    },
                                  }))
                                }
                                className="min-h-[40px] px-2.5 bz-ctrl bg-bz-surface border border-bz-border text-xs text-bz-text focus:border-bz-accent focus:outline-none"
                              >
                                {LINEUP_SLOTS.map((slot) => (
                                  <option key={slot.value} value={slot.value}>
                                    {slot.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => void handleSaveRosterMember(acc)}
                                disabled={savingRosterUid === acc.uid}
                                className="min-h-[38px] px-4 bz-ctrl bg-bz-btn hover:bg-bz-accent border border-bz-border-strong hover:border-bz-accent text-bz-text hover:text-bz-accent-fg text-xs font-semibold transition-colors disabled:opacity-50"
                              >
                                {savingRosterUid === acc.uid ? 'Updating...' : 'Apply Access'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
            </div>

            {/* Right Column: Verified Session Posture + Live Firestore Audit Log */}
            <div className="lg:col-span-5 space-y-6">
              <section className="p-6 bz-card bg-bz-surface border border-bz-border space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-bz-accent" />
                    <h2 className="font-display text-lg font-bold text-bz-text">Session Posture</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    className="min-h-[38px] px-3 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-xs font-medium text-bz-danger inline-flex items-center gap-1.5 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>

                <div className="p-4 bz-sub bg-bz-input border border-bz-border space-y-2.5 text-xs">
                  <div className="flex justify-between gap-3">
                    <span className="text-bz-muted">Display Name</span>
                    <span className="font-semibold text-bz-text truncate">
                      {memberAccount.displayName || 'Not set'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-bz-muted">Verified Email</span>
                    <span className="font-mono text-bz-text-sec truncate">
                      {firebaseEmail ?? memberAccount.email}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-bz-muted">Email Status</span>
                    <span className="font-mono text-bz-accent">
                      {emailVerified ? 'Verified (Google)' : 'Unverified'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-bz-muted">RBAC Role</span>
                    <span className="font-mono text-bz-text">{memberAccount.role}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-bz-muted">Account Status</span>
                    <span className="font-mono text-bz-text-sec">{memberAccount.status}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-bz-muted">Lineup Slot</span>
                    <span className="font-mono text-bz-text-sec">{memberAccount.bandMemberId}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-bz-muted">Device ID</span>
                    <span className="font-mono text-bz-muted">{memberAccount.deviceId}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-bz-muted">Firebase UID</span>
                    <span className="font-mono text-bz-muted truncate max-w-[140px]">
                      {firebaseUid}
                    </span>
                  </div>
                </div>
              </section>

              <section className="p-6 bz-card bg-bz-surface border border-bz-border space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-bz-text">
                    Security Audit Trail
                  </h2>
                  <span className="text-xs font-mono text-bz-muted">Append-Only</span>
                </div>
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-bz-muted py-3">No recorded account events yet.</p>
                ) : (
                  <div className="divide-y divide-bz-border max-h-72 overflow-y-auto">
                    {auditLogs.map((entry) => (
                      <div key={entry.id} className="py-2.5 space-y-1 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-bz-accent">
                            {formatAuditAction(entry.action)}
                          </span>
                          <span className="font-mono text-bz-muted tabular-nums shrink-0">
                            {entry.timeLabel}
                          </span>
                        </div>
                        <p className="text-bz-text-sec leading-relaxed">{entry.summary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
