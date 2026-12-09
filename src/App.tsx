import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  BAND_MEMBERS,
  BAND_PROFILE,
  DISCOGRAPHY_TRACKS,
  INITIAL_CLOUD_ASSETS,
  INITIAL_COLLAB_REQUESTS,
  INITIAL_DOMAINS,
  INITIAL_MONEY_STATE,
  INITIAL_SHOP_ITEMS,
  TOUR_SHOWS,
} from './data/bandData';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  appendMemberAuditLog,
  BAND_ID_TO_SLOT,
  ensureMemberAccount,
  getAccountSwitches,
  isBootstrappedAdminEmail,
  markGettingStartedCompleted,
  updateMemberPlanTier,
} from './services/memberAccounts';
import {
  incrementGuestMonthlyUsage,
  readGuestMonthlyUsage,
  recordAccountMonthlyUsage,
} from './services/aiUsageService';
import {
  fetchSharronBriefing,
  saveSharronOpportunity,
  updateSharronOpportunityStatus,
} from './services/sharronService';
import type {
  AuthSession,
  BandMember,
  CartItem,
  CloudAsset,
  CollabRequest,
  CustomDomain,
  CustomThemeSpec,
  MemberAccountDoc,
  MemberPublicProfileDoc,
  MoneyState,
  NavEntry,
  PageId,
  PageTheme,
  PlanTier,
  SecurityAuditLogDoc,
  SharronOpportunityDoc,
  SharronProposedAction,
  ShopItem,
  Track,
} from './types';
import {
  AI_MONTHLY_LIMITS,
  createEmptyMonthlyUsage,
  getCurrentMonthKey,
  getRemainingForBucket,
  type AiMonthlyUsage,
  type AiUsageBucket,
} from './utils/aiQuotas';
import { audioEngine } from './utils/audioEngine';
import {
  copyTextSafe,
  getDeviceFingerprint,
  safeGetStorage,
  safeSetStorage,
} from './utils/crypto';
import { applyPageSeo } from './utils/seo';
import { applyCustomThemeToDocument } from './utils/themeEngine';
import { BottomNavFooter } from './components/BottomNavFooter';
import { GettingStartedModal } from './components/GettingStartedModal';
import { SharronBriefingModal } from './components/SharronBriefingModal';
import { CashAppCheckoutModal, ZeroTrustStepUpModal } from './components/Modals';
import {
  AboutPage,
  EpkPage,
  HomePage,
  MemberDetailPage,
  MembersPage,
} from './pages/ShowcasePages';
import { DiscographyPage, ShopPage } from './pages/MusicShopPages';
import { CollabPage, TourDatesPage } from './pages/CommunityPages';
import { CustomDomainPage, ProPlanPage } from './pages/ProStudioPages';
import { MemberAccountsPage } from './pages/MemberAccountsPage';
import { CloudStudioPage } from './pages/CloudStudioPage';
import { MoneyCenterPage } from './pages/MoneyCenterPage';
import { SharronManagerPage } from './pages/SharronManagerPage';

function formatTimestamp(ts: unknown): { label: string; millis: number } {
  if (ts instanceof Timestamp) {
    const d = ts.toDate();
    return {
      label: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      millis: d.getTime(),
    };
  }
  return { label: 'Just now', millis: Date.now() };
}

export default function App() {
  // Navigation history stack (No top nav anywhere; controlled by bottom footer Back + Hamburger Menu)
  const [history, setHistory] = useState<NavEntry[]>([{ page: 'home', param: null }]);
  const [menuOpen, setMenuOpen] = useState(false);

  // Audio 30-second preview state
  const [activeTrack, setActiveTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  // Firebase Auth & Firestore Secure Member Accounts state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [memberAccount, setMemberAccount] = useState<MemberAccountDoc | null>(null);
  const [adminAccountsList, setAdminAccountsList] = useState<MemberAccountDoc[]>([]);
  const [auditLogs, setAuditLogs] = useState<SecurityAuditLogDoc[]>([]);
  const [publicProfileOverrides, setPublicProfileOverrides] = useState<
    Record<string, MemberPublicProfileDoc>
  >({});
  const [fatalError, setFatalError] = useState<Error | null>(null);

  // Persisted Free vs. Pro tier (defaults to Free for new visitors; syncs to Firestore when signed in)
  const [guestPlanTier, setGuestPlanTier] = useState<PlanTier>(() => {
    const stored = safeGetStorage<unknown>('bandlinkz_plan_tier', null);
    if (stored === 'pro' || stored === 'free') return stored;
    return 'free';
  });
  const [updatingPlan, setUpdatingPlan] = useState(false);

  const proUnlocked = useMemo(() => {
    if (firebaseUser && memberAccount) {
      return memberAccount.planTier === 'pro';
    }
    return guestPlanTier === 'pro';
  }, [firebaseUser, memberAccount, guestPlanTier]);

  const [customDomains, setCustomDomains] = useState<CustomDomain[]>(() =>
    safeGetStorage('bandlinkz_domains', INITIAL_DOMAINS),
  );
  const [cloudAssets, setCloudAssets] = useState<CloudAsset[]>(() =>
    safeGetStorage('bandlinkz_cloud', INITIAL_CLOUD_ASSETS),
  );
  const [shopItems, setShopItems] = useState<ShopItem[]>(() =>
    safeGetStorage('bandlinkz_shop', INITIAL_SHOP_ITEMS),
  );
  const [moneyState, setMoneyState] = useState<MoneyState>(() =>
    safeGetStorage('bandlinkz_money', INITIAL_MONEY_STATE),
  );
  const [collabRequests, setCollabRequests] = useState<CollabRequest[]>(() =>
    safeGetStorage('bandlinkz_collabs', INITIAL_COLLAB_REQUESTS),
  );

  // Cart, Sharron Custom Theme, Toast & Modals
  const [pageTheme, setPageTheme] = useState<PageTheme>(() => {
    const stored = safeGetStorage<string>('bandlinkz_page_theme', 'studio');
    return stored === 'editorial' || stored === 'zine' ? stored : 'studio';
  });
  const [activeCustomTheme, setActiveCustomTheme] = useState<CustomThemeSpec | null>(() =>
    safeGetStorage<CustomThemeSpec | null>('bandlinkz_custom_theme', null),
  );
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cashAppModalOpen, setCashAppModalOpen] = useState(false);
  const [gettingStartedOpen, setGettingStartedOpen] = useState<boolean>(false);
  const gettingStartedTriggeredForUid = useRef<string | null>(null);
  const [sharronInbox, setSharronInbox] = useState<SharronOpportunityDoc[]>([]);
  const [sharronGreeting, setSharronGreeting] = useState<string | null>(null);
  const [sharronScanning, setSharronScanning] = useState(false);
  const [sharronScanError, setSharronScanError] = useState<string | null>(null);
  const [sharronBriefingOpen, setSharronBriefingOpen] = useState(false);
  const sharronBriefingDeliveredForUid = useRef<string | null>(null);
  const [monthlyAiUsage, setMonthlyAiUsage] = useState<AiMonthlyUsage>(() =>
    readGuestMonthlyUsage(),
  );
  const [toast, setToast] = useState<string | null>(null);
  const [stepUpRequest, setStepUpRequest] = useState<{
    actionLabel: string;
    onApproved: () => void;
  } | null>(null);

  const deviceId = useMemo(() => getDeviceFingerprint(), []);
  const currentView = history[history.length - 1];
  const sharronOpenCount = useMemo(
    () => sharronInbox.filter((o) => o.status === 'new' || o.status === 'approved').length,
    [sharronInbox],
  );

  const isBootstrappedAdmin = isBootstrappedAdminEmail(
    firebaseUser?.email,
    Boolean(firebaseUser?.emailVerified),
  );

  // Derived AuthSession for cross-app UI posture (Home, BottomNavFooter, Step-Up modal)
  const authSession: AuthSession | null = useMemo(() => {
    if (!firebaseUser || !memberAccount) return null;
    return {
      uid: memberAccount.uid,
      provider: memberAccount.walletVerified ? 'Web3 Wallet' : 'Google',
      name: memberAccount.displayName || memberAccount.email,
      email: memberAccount.email,
      identityDetail: `${memberAccount.email} · Verified`,
      walletAddress: memberAccount.payoutWallet || undefined,
      walletVerified: memberAccount.walletVerified,
      role: memberAccount.role,
      status: memberAccount.status,
      bandMemberId: memberAccount.bandMemberId,
      cashtag: memberAccount.cashtag,
      deviceId: memberAccount.deviceId,
      issuedAt: formatTimestamp(memberAccount.updatedAt).label,
    };
  }, [firebaseUser, memberAccount]);

  // Merge static band roster defaults with live Firestore public profile overrides
  const liveMembers: BandMember[] = useMemo(() => {
    return BAND_MEMBERS.map((base) => {
      const slot = BAND_ID_TO_SLOT[base.id];
      const override = slot ? publicProfileOverrides[slot] : undefined;
      if (!override) return base;
      return {
        ...base,
        name: override.name || base.name,
        position: override.position || base.position,
        bio: override.bio || base.bio,
        quote: override.quote || base.quote,
        photo: override.photoUrl || base.photo,
        equipment:
          override.equipmentSummary.length > 0
            ? [{ category: 'Live & Studio Rig', items: override.equipmentSummary }]
            : base.equipment,
      };
    });
  }, [publicProfileOverrides]);

  // Throw fatal Firestore errors during render so ErrorBoundary handles them cleanly
  if (fatalError) {
    throw fatalError;
  }

  // 1. Firebase Auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setMemberAccount(null);
        setAdminAccountsList([]);
        setAuditLogs([]);
        setSharronInbox([]);
        setSharronGreeting(null);
        setSharronScanError(null);
        setSharronBriefingOpen(false);
        setMonthlyAiUsage(readGuestMonthlyUsage());
        gettingStartedTriggeredForUid.current = null;
        sharronBriefingDeliveredForUid.current = null;
        setGettingStartedOpen(false);
        return;
      }

      if (user.emailVerified) {
        void ensureMemberAccount(user, deviceId).catch((err) => {
          console.error('Failed to initialize member account:', err);
          setToast('Unable to sync member account right now');
        });
      }
    });

    return () => unsubscribe();
  }, [deviceId]);

  // 2. Live public /memberProfiles listener (non-PII showcase split)
  useEffect(() => {
    const q = query(
      collection(db, 'memberProfiles'),
      where('memberId', 'in', ['maya', 'marcus', 'elena', 'devon']),
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const next: Record<string, MemberPublicProfileDoc> = {};
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as MemberPublicProfileDoc;
          next[data.memberId] = data;
        });
        setPublicProfileOverrides(next);
      },
      (error) => {
        // Fall back cleanly to bundled default band roster if offline/transient network error;
        // still surface genuine Firestore permission errors through ErrorBoundary.
        const msg = error?.message?.toLowerCase() ?? '';
        if (msg.includes('offline') || msg.includes('unavailable') || msg.includes('network')) {
          console.warn('Public memberProfiles offline fallback active:', error.message);
          return;
        }
        try {
          handleFirestoreError(error, OperationType.LIST, 'memberProfiles');
        } catch (err) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    return () => unsubscribe();
  }, []);

  // 3. Live signed-in user's private /memberAccounts/{uid} listener
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) {
      return;
    }

    const path = `memberAccounts/${firebaseUser.uid}`;
    const unsubscribe = onSnapshot(
      doc(db, 'memberAccounts', firebaseUser.uid),
      (snap) => {
        if (snap.exists()) {
          setMemberAccount(snap.data() as MemberAccountDoc);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (err) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    return () => unsubscribe();
  }, [authReady, firebaseUser]);

  // 4. Live signed-in user's immutable /memberAccounts/{uid}/auditLogs listener
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified || !memberAccount) {
      return;
    }

    const path = `memberAccounts/${firebaseUser.uid}/auditLogs`;
    const q = query(
      collection(db, 'memberAccounts', firebaseUser.uid, 'auditLogs'),
      where('uid', '==', firebaseUser.uid),
      limit(25),
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs
          .map((d) => {
            const raw = d.data() as Omit<SecurityAuditLogDoc, 'id' | 'timeLabel'>;
            const formatted = formatTimestamp(raw.createdAt);
            return {
              ...raw,
              id: d.id,
              timeLabel: formatted.label,
              _sortMs: formatted.millis,
            };
          })
          .sort((a, b) => b._sortMs - a._sortMs)
          .map(({ _sortMs: _ignored, ...rest }) => rest);

        setAuditLogs(rows);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (err) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    return () => unsubscribe();
  }, [authReady, firebaseUser, memberAccount?.uid]);

  // 5. Bootstrapped Band Admin real-time roster listener (/memberAccounts)
  useEffect(() => {
    if (!authReady || !firebaseUser || !isBootstrappedAdmin) {
      setAdminAccountsList([]);
      return;
    }

    const q = query(collection(db, 'memberAccounts'), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as MemberAccountDoc);
        list.sort((a, b) =>
          (a.displayName || a.email).localeCompare(b.displayName || b.email),
        );
        setAdminAccountsList(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'memberAccounts');
        } catch (err) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    return () => unsubscribe();
  }, [authReady, firebaseUser, isBootstrappedAdmin]);

  // 6. Live signed-in user's private /memberAccounts/{uid}/sharronInbox listener
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified || !memberAccount) {
      return;
    }

    const path = `memberAccounts/${firebaseUser.uid}/sharronInbox`;
    const q = query(
      collection(db, 'memberAccounts', firebaseUser.uid, 'sharronInbox'),
      where('uid', '==', firebaseUser.uid),
      limit(30),
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs
          .map((d) => {
            const raw = d.data() as SharronOpportunityDoc;
            const formatted = formatTimestamp(raw.createdAt);
            return {
              ...raw,
              id: d.id,
              timeLabel: formatted.label,
              _sortMs: formatted.millis,
            };
          })
          .sort((a, b) => b._sortMs - a._sortMs)
          .map(({ _sortMs: _ignored, ...rest }) => rest);

        setSharronInbox(rows);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (err) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    return () => unsubscribe();
  }, [authReady, firebaseUser, memberAccount?.uid]);

  // 7. Live signed-in user's monthly AI fair-use counter (/memberAccounts/{uid}/aiUsage/{YYYY-MM})
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified || !memberAccount) {
      return;
    }

    const monthKey = getCurrentMonthKey();
    const ref = doc(db, 'memberAccounts', firebaseUser.uid, 'aiUsage', monthKey);
    const unsubscribe = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          setMonthlyAiUsage(createEmptyMonthlyUsage(monthKey));
          return;
        }
        const data = snap.data() as Partial<AiMonthlyUsage>;
        setMonthlyAiUsage({
          monthKey,
          textCalls: Math.max(0, Math.floor(Number(data.textCalls) || 0)),
          themeRedesigns: Math.max(0, Math.floor(Number(data.themeRedesigns) || 0)),
          hdVoiceCalls: Math.max(0, Math.floor(Number(data.hdVoiceCalls) || 0)),
          transcribeCalls: Math.max(0, Math.floor(Number(data.transcribeCalls) || 0)),
        });
      },
      (error) => {
        // Non-fatal fallback: keep local counter synced if offline or transient error
        console.warn('Monthly AI usage listener fallback:', error?.message ?? error);
      },
    );

    return () => unsubscribe();
  }, [authReady, firebaseUser, memberAccount?.uid]);

  // Auto-open Getting Started popup strictly on a user's first sign-in
  useEffect(() => {
    if (!firebaseUser || !memberAccount) return;
    const localDoneKey = `bandlinkz_getting_started_done_${firebaseUser.uid}`;
    if (
      memberAccount.gettingStartedCompleted === false &&
      !safeGetStorage(localDoneKey, false) &&
      gettingStartedTriggeredForUid.current !== firebaseUser.uid
    ) {
      gettingStartedTriggeredForUid.current = firebaseUser.uid;
      setGettingStartedOpen(true);
    }
  }, [firebaseUser, memberAccount]);

  // Automatically deliver Sharron's sign-in opportunity briefing when Pro + enabled by member
  useEffect(() => {
    if (
      !firebaseUser ||
      !memberAccount ||
      memberAccount.status === 'suspended' ||
      !proUnlocked ||
      !memberAccount.sharronEnabled ||
      gettingStartedOpen ||
      memberAccount.gettingStartedCompleted === false ||
      sharronBriefingDeliveredForUid.current === firebaseUser.uid
    ) {
      return;
    }

    if (getRemainingForBucket(monthlyAiUsage, 'pro', 'textCalls') <= 0) {
      return;
    }

    sharronBriefingDeliveredForUid.current = firebaseUser.uid;
    void (async () => {
      setSharronScanning(true);
      setSharronScanError(null);
      setSharronBriefingOpen(true);
      try {
        const switches = getAccountSwitches(memberAccount);
        const result = await fetchSharronBriefing({
          planTier: 'pro',
          actorId: firebaseUser.uid,
          bandName: BAND_PROFILE.name,
          location: BAND_PROFILE.location,
          genre: BAND_PROFILE.genreLine,
          memberName: memberAccount.displayName || memberAccount.email,
          memberRole: memberAccount.role,
          tracks: DISCOGRAPHY_TRACKS.map((t) => `${t.title} (${t.release})`),
          upcomingCities: TOUR_SHOWS.map((s) => `${s.venue}, ${s.city}`),
          permissions: {
            sharronEnabled: switches.sharronEnabled,
            sharronBookGigsEnabled: switches.sharronBookGigsEnabled,
            sharronSendEpkEnabled: switches.sharronSendEpkEnabled,
            sharronOutreachEnabled: switches.sharronOutreachEnabled,
          },
        });
        handleRecordAiUsage('textCalls');
        setSharronGreeting(result.greeting);
        await Promise.all(
          result.opportunities.slice(0, 4).map((opp) => saveSharronOpportunity(firebaseUser.uid, opp)),
        );
      } catch (error) {
        const msg =
          error instanceof Error ? error.message : 'Unable to load Sharron sign-in briefing';
        setSharronScanError(msg);
        setSharronBriefingOpen(false);
      } finally {
        setSharronScanning(false);
      }
    })();
  }, [
    firebaseUser?.uid,
    memberAccount?.uid,
    memberAccount?.status,
    memberAccount?.sharronEnabled,
    memberAccount?.gettingStartedCompleted,
    proUnlocked,
    gettingStartedOpen,
  ]);

  // Sync active page theme + Sharron custom theme overrides & dynamic SEO
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', pageTheme);
    safeSetStorage('bandlinkz_page_theme', pageTheme);
    applyCustomThemeToDocument(activeCustomTheme);
    safeSetStorage('bandlinkz_custom_theme', activeCustomTheme);
  }, [pageTheme, activeCustomTheme]);

  useEffect(() => {
    applyPageSeo(currentView.page, activeCustomTheme?.bg);
  }, [currentView.page, activeCustomTheme?.bg]);

  // Local studio state persistence (quota & private-mode safe)
  useEffect(() => {
    safeSetStorage('bandlinkz_plan_tier', guestPlanTier);
  }, [guestPlanTier]);

  useEffect(() => {
    safeSetStorage('bandlinkz_domains', customDomains);
  }, [customDomains]);

  useEffect(() => {
    safeSetStorage('bandlinkz_cloud', cloudAssets.slice(0, 12));
  }, [cloudAssets]);

  useEffect(() => {
    safeSetStorage('bandlinkz_shop', shopItems.slice(0, 16));
  }, [shopItems]);

  useEffect(() => {
    safeSetStorage('bandlinkz_money', moneyState);
  }, [moneyState]);

  useEffect(() => {
    safeSetStorage('bandlinkz_collabs', collabRequests);
  }, [collabRequests]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentView]);

  useEffect(() => {
    return () => {
      audioEngine.stop();
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const handleRecordAiUsage = (bucket: AiUsageBucket) => {
    const monthKey = getCurrentMonthKey();
    setMonthlyAiUsage((prev) => {
      const base = prev.monthKey === monthKey ? prev : createEmptyMonthlyUsage(monthKey);
      return {
        ...base,
        [bucket]: base[bucket] + 1,
      };
    });

    if (
      firebaseUser &&
      firebaseUser.emailVerified &&
      memberAccount &&
      memberAccount.status !== 'suspended'
    ) {
      void recordAccountMonthlyUsage(firebaseUser.uid, bucket, monthKey).catch(() => {
        // Non-blocking usage sync; server enforces hard monthly caps
      });
    } else {
      incrementGuestMonthlyUsage(bucket, monthKey);
    }
  };

  const handleSignInGoogle = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user.emailVerified) {
        const account = await ensureMemberAccount(result.user, deviceId);
        setMemberAccount(account);
        showToast(`Signed in as ${account.displayName || account.email} (${account.role})`);
      } else {
        showToast('Please verify your Google email address before continuing');
      }
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        showToast('Google sign-in popup was closed');
      } else {
        console.error('Google sign-in error:', error);
        showToast('Unable to complete Google sign-in');
      }
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      showToast('Signed out of secure member account');
    } catch {
      showToast('Unable to sign out right now');
    }
  };

  const handleCloseGettingStarted = () => {
    setGettingStartedOpen(false);
    if (firebaseUser) {
      try {
        window.localStorage.setItem(
          `bandlinkz_getting_started_done_${firebaseUser.uid}`,
          'true',
        );
      } catch {
        // Ignore storage errors
      }
    }
    if (
      firebaseUser &&
      memberAccount &&
      memberAccount.gettingStartedCompleted === false &&
      memberAccount.status !== 'suspended'
    ) {
      void markGettingStartedCompleted(firebaseUser.uid).catch(() => {
        // Non-blocking walkthrough flag update
      });
    }
  };

  const handleApplyCustomTheme = (spec: CustomThemeSpec | null) => {
    if (!spec || spec.resetToDefault) {
      setPageTheme(spec?.baseLayout ?? 'studio');
      setActiveCustomTheme(null);
      return;
    }
    setPageTheme(spec.baseLayout);
    setActiveCustomTheme(spec);
  };

  const navigate = (page: PageId, param: string | null = null) => {
    setMenuOpen(false);
    if (currentView.page === page && currentView.param === param) return;
    setHistory((prev) => [...prev, { page, param }]);
  };

  const goBack = () => {
    setMenuOpen(false);
    if (history.length > 1) {
      setHistory((prev) => prev.slice(0, -1));
    }
  };

  const handleSelectPlanTier = async (nextTier: PlanTier) => {
    if (firebaseUser && memberAccount) {
      if (memberAccount.status === 'suspended') {
        showToast('Suspended accounts cannot change plans');
        return;
      }
      setUpdatingPlan(true);
      try {
        await updateMemberPlanTier(firebaseUser.uid, nextTier, deviceId);
        setGuestPlanTier(nextTier);
        showToast(
          nextTier === 'pro'
            ? 'Bandlinkz Pro activated (14-day trial synced to your account)'
            : 'Switched account to Bandlinkz Free',
        );
      } catch (error) {
        showToast(error instanceof Error ? error.message : 'Unable to update plan tier');
      } finally {
        setUpdatingPlan(false);
      }
      return;
    }

    setGuestPlanTier(nextTier);
    showToast(
      nextTier === 'pro'
        ? '14-day Bandlinkz Pro preview activated'
        : 'Switched to Bandlinkz Free version',
    );
  };

  const handleToggleTrack = (track: Track) => {
    if (activeTrack?.id === track.id && isPlaying) {
      audioEngine.stop();
      setIsPlaying(false);
      return;
    }
    setActiveTrack(track);
    setIsPlaying(true);
    setElapsed(0);
    audioEngine.playTrack(
      track,
      (sec) => setElapsed(sec),
      () => {
        setIsPlaying(false);
        setElapsed(0);
      },
      (fallbackReason) => {
        showToast(fallbackReason);
      },
    );
  };

  const handleAddToCart = (
    item: { id: string; title: string; price: number; variant: string },
    openCheckoutNow = false,
  ) => {
    const cartKey = `${item.id}-${item.variant}`;
    setCart((prev) => {
      const existing = prev.find((c) => c.cartKey === cartKey);
      if (existing) {
        return prev.map((c) => (c.cartKey === cartKey ? { ...c, qty: c.qty + 1 } : c));
      }
      return [...prev, { ...item, cartKey, qty: 1 }];
    });
    if (openCheckoutNow) {
      setCashAppModalOpen(true);
    } else {
      showToast(`Added ${item.title} to bag`);
    }
  };

  const handleBuySong = (track: Track) => {
    handleAddToCart(
      {
        id: track.id,
        title: `${track.title} (Digital WAV/MP3)`,
        price: track.price,
        variant: 'Digital Track',
      },
      true,
    );
  };

  const handleRemoveFromCart = (cartKey: string) => {
    setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
  };

  const handleCashAppOrderCompleted = (total: number, note: string) => {
    setMoneyState((prev) => ({
      ...prev,
      treasuryBalance: +(prev.treasuryBalance + total).toFixed(2),
      breakdown: {
        ...prev.breakdown,
        cashApp: +(prev.breakdown.cashApp + total).toFixed(2),
      },
      ledger: [
        {
          id: `tx-${Date.now()}`,
          type: 'IN',
          title: note.replace(/^Bandlinkz Order:\s*/, ''),
          category: 'Shop Cash App Sale',
          method: 'Cash App',
          amount: total,
          date: 'Today',
        },
        ...prev.ledger,
      ],
    }));
    setCart([]);
    setCashAppModalOpen(false);
    showToast('Payment recorded in Money Center — thank you for supporting indie music');
  };

  const handlePublishDesignToShop = (
    title: string,
    dataUrl: string,
    mode: 'tshirt' | 'logo',
  ) => {
    const newProduct: ShopItem = {
      id: `custom-${Date.now()}`,
      title,
      category: 'Merch',
      price: mode === 'tshirt' ? 32.0 : 14.0,
      image: dataUrl,
      description:
        mode === 'tshirt'
          ? 'Custom Bandlinkz Studio limited-run screenprint tee created in the Cloud Canvas.'
          : 'Die-cut holographic sticker & embroidered patch pack created in the Cloud Canvas.',
      variants: mode === 'tshirt' ? ['S', 'M', 'L', 'XL'] : ['Sticker + Patch Pack'],
    };
    setShopItems((prev) => [newProduct, ...prev]);
  };

  const handleSubmitCollab = (req: Omit<CollabRequest, 'id' | 'submittedAt'>) => {
    const newReq: CollabRequest = {
      ...req,
      id: `col-${Date.now()}`,
      submittedAt: 'Just now',
    };
    setCollabRequests((prev) => [newReq, ...prev]);
  };

  const handleScanSharronOpportunities = async () => {
    if (!firebaseUser || !memberAccount || memberAccount.status === 'suspended') {
      showToast('Sign in to an active member account to scan opportunities');
      return;
    }
    const activeTier: PlanTier = proUnlocked ? 'pro' : 'free';
    if (getRemainingForBucket(monthlyAiUsage, activeTier, 'textCalls') <= 0) {
      const limitCount = AI_MONTHLY_LIMITS[activeTier].textCalls;
      const msg =
        activeTier === 'free'
          ? `Monthly Free briefing limit reached (${limitCount}/${limitCount}). Upgrade to Pro for 250/mo.`
          : `Monthly Sharron chats & briefings limit reached (${limitCount}/${limitCount}). Resets next month.`;
      setSharronScanError(msg);
      showToast(msg);
      return;
    }
    setSharronScanning(true);
    setSharronScanError(null);
    try {
      const switches = getAccountSwitches(memberAccount);
      const result = await fetchSharronBriefing({
        planTier: activeTier,
        actorId: firebaseUser.uid,
        bandName: BAND_PROFILE.name,
        location: BAND_PROFILE.location,
        genre: BAND_PROFILE.genreLine,
        memberName: memberAccount.displayName || memberAccount.email,
        memberRole: memberAccount.role,
        tracks: DISCOGRAPHY_TRACKS.map((t) => `${t.title} (${t.release})`),
        upcomingCities: TOUR_SHOWS.map((s) => `${s.venue}, ${s.city}`),
        permissions: {
          sharronEnabled: switches.sharronEnabled,
          sharronBookGigsEnabled: switches.sharronBookGigsEnabled,
          sharronSendEpkEnabled: switches.sharronSendEpkEnabled,
          sharronOutreachEnabled: switches.sharronOutreachEnabled,
        },
      });
      handleRecordAiUsage('textCalls');
      setSharronGreeting(result.greeting);
      await Promise.all(
        result.opportunities
          .slice(0, activeTier === 'pro' ? 4 : 2)
          .map((opp) => saveSharronOpportunity(firebaseUser.uid, opp)),
      );
      showToast(
        activeTier === 'pro'
          ? `Sharron delivered ${result.opportunities.length} fresh opportunities`
          : `Sharron delivered ${result.opportunities.length} Free preview leads`,
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to scan opportunities right now';
      setSharronScanError(msg);
      showToast(msg);
    } finally {
      setSharronScanning(false);
    }
  };

  const handleSaveProposalToInbox = async (
    proposal: SharronProposedAction,
  ): Promise<SharronOpportunityDoc | null> => {
    if (!firebaseUser || !memberAccount || memberAccount.status === 'suspended') {
      showToast('Sign in to an active member account to save proposals');
      return null;
    }
    try {
      const saved = await saveSharronOpportunity(firebaseUser.uid, proposal);
      showToast(`Saved "${proposal.title}" to Sharron Inbox`);
      return saved;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Unable to save proposal');
      return null;
    }
  };

  const handleExecuteSharronOpportunity = async (
    item: SharronProposedAction,
    existingDocId?: string,
  ) => {
    if (!firebaseUser || !memberAccount || memberAccount.status === 'suspended') {
      showToast('Sign in to an active member account to approve actions');
      return;
    }
    if (!proUnlocked) {
      showToast('Upgrade to Bandlinkz Pro to execute Sharron actions');
      navigate('pro');
      return;
    }
    const switches = getAccountSwitches(memberAccount);
    if (!switches[item.requiredPermission]) {
      showToast('Enable the matching Sharron permission before executing');
      return;
    }

    // Execute the concrete in-app Bandlinkz action
    if (item.actionType === 'draft_gig_booking') {
      setMoneyState((prev) => ({
        ...prev,
        gigs: [
          {
            id: `gig-sh-${Date.now()}`,
            venue: item.targetEntity || 'Venue Lead',
            city: item.locationOrChannel || BAND_PROFILE.location,
            date: 'Sharron Proposal',
            amount: item.proposedFee > 0 ? item.proposedFee : 500,
            status: 'Pending',
            method: 'Cash App / USDC',
          },
          ...prev.gigs,
        ],
      }));
      await copyTextSafe(item.draftText);
      showToast(`Queued gig invoice for ${item.targetEntity} in Money Center & copied pitch`);
    } else if (item.actionType === 'draft_epk_pitch') {
      await copyTextSafe(item.draftText);
      showToast(`Copied EPK pitch for ${item.targetEntity} — ready to send`);
    } else if (item.actionType === 'propose_collab_request') {
      handleSubmitCollab({
        artistName: item.targetEntity || 'Partner Lead',
        genre:
          item.category === 'pod'
            ? 'Merch POD'
            : item.category === 'distribution'
              ? 'Distribution'
              : BAND_PROFILE.genreLine,
        portfolioUrl: 'https://bandlinkz.app',
        collabType: item.locationOrChannel || 'Sharron Outreach',
        message: item.draftText,
      });
      await copyTextSafe(item.draftText);
      showToast(`Logged outreach for ${item.targetEntity} in Collab Hub & copied draft`);
    } else if (item.actionType === 'propose_ip_protection') {
      await copyTextSafe(item.draftText);
      showToast(`Copied IP checklist for ${item.targetEntity} — open sovranlyIP.com to register`);
    } else {
      await copyTextSafe(item.draftText);
      showToast(`Copied expansion plan: ${item.title}`);
    }

    try {
      let targetDocId = existingDocId;
      if (!targetDocId) {
        const created = await saveSharronOpportunity(firebaseUser.uid, item);
        targetDocId = created.id;
      }
      await updateSharronOpportunityStatus(firebaseUser.uid, targetDocId, 'executed');
      await appendMemberAuditLog(
        firebaseUser.uid,
        firebaseUser.uid,
        'SHARRON_ACTION',
        `Approved Sharron action: ${item.title}`.slice(0, 160),
        deviceId,
      );
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Unable to record Sharron execution');
    }
  };

  const handleDismissSharronOpportunity = async (itemId: string) => {
    if (!firebaseUser || !memberAccount || memberAccount.status === 'suspended') return;
    try {
      await updateSharronOpportunityStatus(firebaseUser.uid, itemId, 'dismissed');
      showToast('Opportunity dismissed');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Unable to dismiss opportunity');
    }
  };

  const requestStepUp = (actionLabel: string, onApproved: () => void) => {
    setStepUpRequest({
      actionLabel,
      onApproved: () => {
        if (firebaseUser && memberAccount && memberAccount.status !== 'suspended') {
          void appendMemberAuditLog(
            firebaseUser.uid,
            firebaseUser.uid,
            'STEP_UP_APPROVED',
            `Step-up approved: ${actionLabel}`,
            deviceId,
          ).catch(() => {
            // Non-blocking audit log write
          });
        }
        setStepUpRequest(null);
        onApproved();
      },
    });
  };

  return (
    <div className="min-h-screen bg-bz-bg text-bz-text flex flex-col">
      {/* Live Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bz-ctrl bg-bz-accent text-bz-accent-fg font-medium text-xs sm:text-sm shadow-xl max-w-[90vw] text-center"
        >
          {toast}
        </div>
      )}

      {/* Main Purpose-Built Page Canvas (Zero Top Navigation) */}
      <main className="flex-1 w-full">
        {currentView.page === 'home' && (
          <HomePage
            navigate={navigate}
            activeTrack={activeTrack}
            isPlaying={isPlaying}
            elapsed={elapsed}
            onToggleTrack={handleToggleTrack}
            authSession={authSession}
            proUnlocked={proUnlocked}
            customDomains={customDomains}
            members={liveMembers}
            pageTheme={pageTheme}
            activeCustomTheme={activeCustomTheme}
            sharronOpenCount={sharronOpenCount}
          />
        )}
        {currentView.page === 'about' && (
          <AboutPage navigate={navigate} pageTheme={pageTheme} />
        )}
        {currentView.page === 'members' && (
          <MembersPage members={liveMembers} navigate={navigate} pageTheme={pageTheme} />
        )}
        {currentView.page === 'member-detail' && (
          <MemberDetailPage
            memberId={currentView.param}
            members={liveMembers}
            navigate={navigate}
          />
        )}
        {currentView.page === 'epk' && <EpkPage showToast={showToast} />}
        {currentView.page === 'discography' && (
          <DiscographyPage
            activeTrack={activeTrack}
            isPlaying={isPlaying}
            elapsed={elapsed}
            onToggleTrack={handleToggleTrack}
            onBuySong={handleBuySong}
          />
        )}
        {currentView.page === 'tour' && <TourDatesPage showToast={showToast} />}
        {currentView.page === 'collab' && (
          <CollabPage
            requests={collabRequests}
            onSubmitRequest={handleSubmitCollab}
            showToast={showToast}
          />
        )}
        {currentView.page === 'shop' && (
          <ShopPage
            shopItems={shopItems}
            cart={cart}
            onAddToCart={handleAddToCart}
            onRemoveFromCart={handleRemoveFromCart}
            onOpenCashAppModal={() => setCashAppModalOpen(true)}
          />
        )}
        {currentView.page === 'pro' && (
          <ProPlanPage
            proUnlocked={proUnlocked}
            isSignedIn={Boolean(firebaseUser && memberAccount)}
            updatingPlan={updatingPlan}
            onSelectPlanTier={handleSelectPlanTier}
            navigate={navigate}
            showToast={showToast}
          />
        )}
        {currentView.page === 'domains' && (
          <CustomDomainPage
            proUnlocked={proUnlocked}
            domains={customDomains}
            setDomains={setCustomDomains}
            navigate={navigate}
            showToast={showToast}
          />
        )}
        {currentView.page === 'cloud' && (
          <CloudStudioPage
            proUnlocked={proUnlocked}
            cloudAssets={cloudAssets}
            setCloudAssets={setCloudAssets}
            onPublishDesignToShop={handlePublishDesignToShop}
            navigate={navigate}
            showToast={showToast}
          />
        )}
        {currentView.page === 'money' && (
          <MoneyCenterPage
            proUnlocked={proUnlocked}
            moneyState={moneyState}
            setMoneyState={setMoneyState}
            requestStepUp={requestStepUp}
            navigate={navigate}
            showToast={showToast}
          />
        )}
        {currentView.page === 'sharron' && (
          <SharronManagerPage
            proUnlocked={proUnlocked}
            firebaseUid={firebaseUser?.uid ?? null}
            memberAccount={memberAccount}
            opportunities={sharronInbox}
            briefingGreeting={sharronGreeting}
            isScanning={sharronScanning}
            scanError={sharronScanError}
            pageTheme={pageTheme}
            activeCustomTheme={activeCustomTheme}
            onApplyCustomTheme={handleApplyCustomTheme}
            monthlyAiUsage={monthlyAiUsage}
            onRecordAiUsage={handleRecordAiUsage}
            onScanOpportunities={handleScanSharronOpportunities}
            onSaveProposalToInbox={handleSaveProposalToInbox}
            onExecuteOpportunity={handleExecuteSharronOpportunity}
            onDismissOpportunity={handleDismissSharronOpportunity}
            navigate={navigate}
            showToast={showToast}
          />
        )}
        {currentView.page === 'auth' && (
          <MemberAccountsPage
            authReady={authReady}
            firebaseEmail={firebaseUser?.email ?? null}
            firebaseUid={firebaseUser?.uid ?? null}
            emailVerified={Boolean(firebaseUser?.emailVerified)}
            memberAccount={memberAccount}
            isBootstrappedAdmin={isBootstrappedAdmin}
            adminAccountsList={adminAccountsList}
            auditLogs={auditLogs}
            members={liveMembers}
            publicProfileOverrides={publicProfileOverrides}
            onSignInGoogle={handleSignInGoogle}
            onSignOut={handleSignOut}
            onOpenGettingStarted={() => setGettingStartedOpen(true)}
            showToast={showToast}
          />
        )}
      </main>

      {/* Persistent Bottom Footer (Holds 🔙 Back Button + Full-App Hamburger Menu) */}
      <BottomNavFooter
        currentView={currentView}
        canGoBack={history.length > 1}
        menuOpen={menuOpen}
        setMenuOpen={setMenuOpen}
        onGoBack={goBack}
        onNavigate={navigate}
        activeTrack={activeTrack}
        isPlaying={isPlaying}
        elapsed={elapsed}
        onToggleTrack={handleToggleTrack}
        cart={cart}
        onOpenCart={() => setCashAppModalOpen(true)}
        pageTheme={pageTheme}
        activeCustomTheme={activeCustomTheme}
        onApplyCustomTheme={handleApplyCustomTheme}
        onOpenGettingStarted={() => setGettingStartedOpen(true)}
        proUnlocked={proUnlocked}
        authSession={authSession}
        members={liveMembers}
        sharronOpenCount={sharronOpenCount}
        monthlyAiUsage={monthlyAiUsage}
        onRecordAiUsage={handleRecordAiUsage}
        showToast={showToast}
      />

      {/* Getting Started Walkthrough Popup */}
      <GettingStartedModal
        open={gettingStartedOpen}
        isSignedIn={Boolean(firebaseUser && memberAccount)}
        onClose={handleCloseGettingStarted}
        onNavigate={navigate}
      />

      {/* Sharron AI Sign-In Opportunity Briefing Modal */}
      <SharronBriefingModal
        open={sharronBriefingOpen}
        greeting={sharronGreeting}
        opportunities={sharronInbox}
        isLoading={sharronScanning}
        onOpenSharron={() => {
          setSharronBriefingOpen(false);
          navigate('sharron');
        }}
        onClose={() => setSharronBriefingOpen(false)}
      />

      {/* Seamless Cash App Checkout Modal */}
      {cashAppModalOpen && (
        <CashAppCheckoutModal
          cart={cart}
          onClose={() => setCashAppModalOpen(false)}
          onCompletePaid={handleCashAppOrderCompleted}
          showToast={showToast}
        />
      )}

      {/* Zero-Trust Step-Up Approval Modal */}
      {stepUpRequest && (
        <ZeroTrustStepUpModal
          actionLabel={stepUpRequest.actionLabel}
          authSession={authSession}
          onConfirm={stepUpRequest.onApproved}
          onCancel={() => setStepUpRequest(null)}
        />
      )}
    </div>
  );
}
