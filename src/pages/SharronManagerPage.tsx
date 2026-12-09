import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bot,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  FileText,
  Handshake,
  Lock,
  Mic,
  Package,
  Radio,
  RefreshCw,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import { BAND_PROFILE, DISCOGRAPHY_TRACKS, TOUR_SHOWS } from '../data/bandData';
import {
  appendMemberAuditLog,
  getAccountSwitches,
  updateMemberAccountSwitch,
} from '../services/memberAccounts';
import {
  buildSovranlyIpUrl,
  sendSharronAgentMessage,
  SharronApiError,
} from '../services/sharronService';
import type {
  CustomThemeSpec,
  MemberAccountDoc,
  PageId,
  PageTheme,
  PlanTier,
  SharronCategory,
  SharronChatMessage,
  SharronOpportunityDoc,
  SharronPermissionKey,
  SharronProposedAction,
} from '../types';
import {
  AI_MONTHLY_LIMITS,
  getRemainingForBucket,
  type AiMonthlyUsage,
  type AiUsageBucket,
} from '../utils/aiQuotas';
import { copyTextSafe, formatCurrency, getDeviceFingerprint } from '../utils/crypto';
import { sharronVoice } from '../utils/voiceEngine';
import { SharronThemeStudioBar } from '../components/SharronThemeStudioBar';

interface SharronManagerPageProps {
  proUnlocked: boolean;
  firebaseUid: string | null;
  memberAccount: MemberAccountDoc | null;
  opportunities: SharronOpportunityDoc[];
  briefingGreeting: string | null;
  isScanning: boolean;
  scanError: string | null;
  pageTheme: PageTheme;
  activeCustomTheme: CustomThemeSpec | null;
  onApplyCustomTheme: (spec: CustomThemeSpec | null) => void;
  monthlyAiUsage: AiMonthlyUsage;
  onRecordAiUsage: (bucket: AiUsageBucket) => void;
  onScanOpportunities: () => Promise<void>;
  onSaveProposalToInbox: (proposal: SharronProposedAction) => Promise<SharronOpportunityDoc | null>;
  onExecuteOpportunity: (
    item: SharronProposedAction,
    existingDocId?: string,
  ) => Promise<void>;
  onDismissOpportunity: (itemId: string) => Promise<void>;
  navigate: (page: PageId) => void;
  showToast: (msg: string) => void;
}

const SHARRON_PERMISSIONS: {
  key: SharronPermissionKey;
  label: string;
  description: string;
}[] = [
  {
    key: 'sharronEnabled',
    label: 'Sign-In Opportunity Briefings',
    description:
      'Allow Sharron to scan and present fresh gig, press, collab, and IP opportunities automatically when you sign in.',
  },
  {
    key: 'sharronBookGigsEnabled',
    label: 'Book Gigs & Queue Venue Invoices',
    description:
      'Permit Sharron to draft venue booking inquiries and add pending gig guarantee invoices to Money Center when you approve.',
  },
  {
    key: 'sharronSendEpkEnabled',
    label: 'Prepare & Dispatch EPK Pitches',
    description:
      'Permit Sharron to assemble tailored Electric Press Kit pitches for blogs, zines, and college radio upon your approval.',
  },
  {
    key: 'sharronOutreachEnabled',
    label: 'Collabs, POD, Distribution & IP Requests',
    description:
      'Permit Sharron to log collaboration outreach, prepare partner checklists, and stage sovranlyIP.com IP registration handoffs.',
  },
];

const QUICK_PROMPTS = [
  'Redesign our page in a warm minimalist editorial gallery theme with crimson accents',
  'Draft a regional indie gig booking inquiry in Seattle with a realistic venue guarantee',
  'Prepare an EPK pitch for Pacific Northwest college radio featuring Neon Static',
  'Check which tracks, splits, and merch artwork we should register on sovranlyIP.com',
];

function categoryLabel(cat: SharronCategory): string {
  switch (cat) {
    case 'gig':
      return 'Gig Booking';
    case 'epk':
      return 'EPK Press';
    case 'collab':
      return 'Collab';
    case 'distribution':
      return 'Distribution';
    case 'pod':
      return 'POD Merch';
    case 'ip':
      return 'SovranlyIP';
    case 'strategy':
      return 'Expansion';
  }
}

function permissionLabel(key: SharronPermissionKey): string {
  switch (key) {
    case 'sharronEnabled':
      return 'Sign-In Briefings';
    case 'sharronBookGigsEnabled':
      return 'Book Gigs Permission';
    case 'sharronSendEpkEnabled':
      return 'EPK Pitch Permission';
    case 'sharronOutreachEnabled':
      return 'Outreach & IP Permission';
  }
}

function actionCtaLabel(actionType: SharronProposedAction['actionType']): string {
  switch (actionType) {
    case 'draft_gig_booking':
      return 'Approve & Queue Gig Invoice';
    case 'draft_epk_pitch':
      return 'Approve & Copy EPK Pitch';
    case 'propose_collab_request':
      return 'Approve & Log Outreach';
    case 'propose_ip_protection':
      return 'Approve & Prep IP Handoff';
    case 'suggest_expansion_roadmap':
      return 'Approve & Copy Plan';
  }
}

export function SharronManagerPage({
  proUnlocked,
  firebaseUid,
  memberAccount,
  opportunities,
  briefingGreeting,
  isScanning,
  scanError,
  pageTheme,
  activeCustomTheme,
  onApplyCustomTheme,
  monthlyAiUsage,
  onRecordAiUsage,
  onScanOpportunities,
  onSaveProposalToInbox,
  onExecuteOpportunity,
  onDismissOpportunity,
  navigate,
  showToast,
}: SharronManagerPageProps) {
  const deviceId = useMemo(() => getDeviceFingerprint(), []);
  const [activeTab, setActiveTab] = useState<'inbox' | 'agent' | 'permissions' | 'ecosystem'>(
    'inbox',
  );
  const [inboxFilter, setInboxFilter] = useState<'active' | 'executed' | 'all'>('active');
  const [togglingKey, setTogglingKey] = useState<SharronPermissionKey | null>(null);
  const [executingId, setExecutingId] = useState<string | null>(null);
  const [themeDrawerOpen, setThemeDrawerOpen] = useState(true);

  // Voice Input & Output state
  const [voiceAutoSpeak, setVoiceAutoSpeak] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isRecordingChat, setIsRecordingChat] = useState(false);
  const [isTranscribingChat, setIsTranscribingChat] = useState(false);

  // Agentic Console Chat State
  const [chatMessages, setChatMessages] = useState<SharronChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  useEffect(() => {
    const off = sharronVoice.onSpeakingChange(setIsSpeaking);
    return () => {
      off();
      sharronVoice.cancelRecording();
    };
  }, []);

  const switches = getAccountSwitches(memberAccount);
  const isSignedIn = Boolean(firebaseUid && memberAccount);
  const isSuspended = memberAccount?.status === 'suspended';

  const activePermissionCount = [
    switches.sharronEnabled,
    switches.sharronBookGigsEnabled,
    switches.sharronSendEpkEnabled,
    switches.sharronOutreachEnabled,
  ].filter(Boolean).length;

  const filteredOpportunities = useMemo(() => {
    if (inboxFilter === 'active') {
      return opportunities.filter((o) => o.status === 'new' || o.status === 'approved');
    }
    if (inboxFilter === 'executed') {
      return opportunities.filter((o) => o.status === 'executed');
    }
    return opportunities.filter((o) => o.status !== 'dismissed');
  }, [opportunities, inboxFilter]);

  const activeCount = useMemo(
    () => opportunities.filter((o) => o.status === 'new' || o.status === 'approved').length,
    [opportunities],
  );

  const hasPermission = (key: SharronPermissionKey): boolean => {
    return Boolean(switches[key]);
  };

  const activeTier: PlanTier = proUnlocked ? 'pro' : 'free';
  const limits = AI_MONTHLY_LIMITS[activeTier];
  const textRemaining = getRemainingForBucket(monthlyAiUsage, activeTier, 'textCalls');
  const hdVoiceRemaining = getRemainingForBucket(monthlyAiUsage, activeTier, 'hdVoiceCalls');
  const micRemaining = getRemainingForBucket(monthlyAiUsage, activeTier, 'transcribeCalls');

  const speakWithQuota = (spokenText: string) => {
    void sharronVoice.speak(spokenText, {
      planTier: activeTier,
      actorId: firebaseUid,
      allowHdVoice: proUnlocked && hdVoiceRemaining > 0,
      onHdVoiceUsed: () => onRecordAiUsage('hdVoiceCalls'),
    });
  };

  const handleTogglePermission = async (key: SharronPermissionKey) => {
    if (!firebaseUid || !memberAccount || isSuspended) {
      showToast('Sign in to an active member account to adjust Sharron permissions');
      return;
    }
    const nextVal = !switches[key];
    setTogglingKey(key);
    try {
      await updateMemberAccountSwitch(firebaseUid, key, nextVal, deviceId);
      const label = SHARRON_PERMISSIONS.find((p) => p.key === key)?.label ?? key;
      showToast(`${label} turned ${nextVal ? 'ON' : 'OFF'}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update Sharron permission');
    } finally {
      setTogglingKey(null);
    }
  };

  const handleCopyDraft = async (text: string, label: string) => {
    const ok = await copyTextSafe(text);
    showToast(ok ? `Copied ${label} draft to clipboard` : 'Select and copy the draft text manually');
  };

  const handleRunExecute = async (item: SharronProposedAction, existingDocId?: string) => {
    if (!isSignedIn || isSuspended) {
      showToast('Sign in to an active member account to approve Sharron actions');
      return;
    }
    if (!proUnlocked) {
      showToast('1-tap agentic execution requires Bandlinkz Pro — compare Free vs. Pro');
      navigate('pro');
      return;
    }
    if (!hasPermission(item.requiredPermission)) {
      showToast(`Turn ON "${permissionLabel(item.requiredPermission)}" before executing`);
      return;
    }
    const key = existingDocId ?? item.title;
    setExecutingId(key);
    try {
      await onExecuteOpportunity(item, existingDocId);
    } finally {
      setExecutingId(null);
    }
  };

  const handleSendMessage = async (promptOverride?: string) => {
    const text = (promptOverride ?? chatInput).trim();
    if (!text || sendingChat) return;
    if (!isSignedIn || !memberAccount) {
      showToast('Sign in to your member account to collaborate with Sharron');
      return;
    }
    if (!proUnlocked) {
      setChatError('The Sharron Agentic Console is part of Bandlinkz Pro ($19/mo or 14-day trial).');
      showToast('Upgrade to Pro to unlock Sharron Agentic Console');
      return;
    }
    if (textRemaining <= 0) {
      const msg = `Monthly Sharron chats & briefings limit reached (${limits.textCalls}/${limits.textCalls}). Resets next month.`;
      setChatError(msg);
      showToast(msg);
      return;
    }

    const userMsg: SharronChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      text,
      timeLabel: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    setChatInput('');
    setChatError(null);
    setSendingChat(true);

    try {
      const result = await sendSharronAgentMessage({
        planTier: 'pro',
        actorId: firebaseUid,
        message: text,
        history: nextHistory.slice(-8).map((m) => ({ role: m.role, text: m.text })),
        bandName: BAND_PROFILE.name,
        location: BAND_PROFILE.location,
        genre: BAND_PROFILE.genreLine,
        memberName: memberAccount.displayName || memberAccount.email,
        memberRole: memberAccount.role,
        tracks: DISCOGRAPHY_TRACKS.map((t) => `${t.title} (${t.release})`),
        permissions: {
          sharronEnabled: switches.sharronEnabled,
          sharronBookGigsEnabled: switches.sharronBookGigsEnabled,
          sharronSendEpkEnabled: switches.sharronSendEpkEnabled,
          sharronOutreachEnabled: switches.sharronOutreachEnabled,
        },
      });
      onRecordAiUsage('textCalls');

      const assistantMsg: SharronChatMessage = {
        id: `sh-${Date.now()}`,
        role: 'assistant',
        text: result.reply,
        proposedActions: result.proposedActions,
        themeUpdate: result.themeUpdate ?? null,
        timeLabel: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setChatMessages((prev) => [...prev, assistantMsg]);

      if (result.themeUpdate) {
        onApplyCustomTheme(result.themeUpdate.resetToDefault ? null : result.themeUpdate);
        showToast(`Sharron redesigned your page: "${result.themeUpdate.themeName}"`);
      }

      if (voiceAutoSpeak && result.reply) {
        speakWithQuota(result.reply);
      }

      if (firebaseUid && !isSuspended && (result.proposedActions.length > 0 || result.themeUpdate)) {
        const summary = result.themeUpdate
          ? `Sharron redesigned page theme to ${result.themeUpdate.themeName}`
          : `Sharron drafted ${result.proposedActions.length} proposal(s): ${result.proposedActions[0].title}`;
        void appendMemberAuditLog(
          firebaseUid,
          firebaseUid,
          'SHARRON_ACTION',
          summary.slice(0, 160),
          deviceId,
        ).catch(() => {
          // Non-blocking audit log
        });
      }
    } catch (error) {
      if (error instanceof SharronApiError && error.code === 'PRO_REQUIRED') {
        setChatError(error.message);
        showToast('Upgrade to Pro to unlock Sharron Agentic Console');
      } else {
        const msg =
          error instanceof Error ? error.message : 'Unable to reach Sharron AI manager right now.';
        setChatError(msg);
        showToast(msg);
      }
    } finally {
      setSendingChat(false);
    }
  };

  const handleToggleChatMic = async () => {
    if (isRecordingChat) {
      setIsRecordingChat(false);
      setIsTranscribingChat(true);
      setChatError(null);
      try {
        const transcript = await sharronVoice.stopRecordingAndTranscribe({
          planTier: 'pro',
          actorId: firebaseUid,
        });
        onRecordAiUsage('transcribeCalls');
        if (transcript) {
          setChatInput(transcript);
          await handleSendMessage(transcript);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to capture voice command.';
        setChatError(msg);
        showToast(msg);
      } finally {
        setIsTranscribingChat(false);
      }
      return;
    }

    if (!proUnlocked) {
      const msg = 'Voice mic input requires Bandlinkz Pro. Type your request below.';
      setChatError(msg);
      showToast(msg);
      return;
    }

    if (micRemaining <= 0) {
      const msg = `Monthly voice mic limit reached (${AI_MONTHLY_LIMITS.pro.transcribeCalls}/${AI_MONTHLY_LIMITS.pro.transcribeCalls}). Type your message instead.`;
      setChatError(msg);
      showToast(msg);
      return;
    }

    try {
      setChatError(null);
      await sharronVoice.startRecording();
      setIsRecordingChat(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Microphone access blocked. You can type your request below.';
      setChatError(msg);
      showToast(msg);
    }
  };

  const sovranlyMainUrl = buildSovranlyIpUrl({
    band: BAND_PROFILE.name,
    assetType: 'catalog-and-splits',
    title: `${BAND_PROFILE.name} Catalog`,
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-28 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-mono text-bz-accent">
            AI Digital Band Manager · Permission-Gated Agent
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-bz-text">
            Sharron
          </h1>
          <p className="text-sm sm:text-base text-bz-muted">
            Your artist-first digital manager for {BAND_PROFILE.name}. With your explicit
            permission, Sharron hunts for gig leads, drafts EPK pitches, coordinates collab and
            merch expansion, and bridges your catalog to{' '}
            <span className="text-bz-text font-medium">sovranlyIP.com</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-end">
          <button
            type="button"
            onClick={() => {
              if (isSpeaking) {
                sharronVoice.stopSpeaking();
              } else {
                setVoiceAutoSpeak((prev) => !prev);
              }
            }}
            className="min-h-[44px] px-3.5 bz-ctrl bg-bz-surface border border-bz-border hover:border-bz-accent text-bz-text text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            {voiceAutoSpeak ? (
              <Volume2 className={`w-4 h-4 text-bz-accent ${isSpeaking ? 'animate-pulse' : ''}`} />
            ) : (
              <VolumeX className="w-4 h-4 text-bz-muted" />
            )}
            <span>{isSpeaking ? 'Stop Voice' : voiceAutoSpeak ? 'Voice ON' : 'Voice OFF'}</span>
          </button>

          {isSignedIn ? (
            <button
              type="button"
              onClick={() => void onScanOpportunities()}
              disabled={isScanning || isSuspended}
              className="min-h-[44px] px-4 py-2.5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${isScanning ? 'animate-spin' : ''}`} />
              <span>{isScanning ? 'Scanning Leads...' : 'Scan Fresh Opportunities'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('auth')}
              className="min-h-[44px] px-4 py-2.5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Shield className="w-4 h-4" />
              <span>Sign In to Activate Sharron</span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Direct Theme Redesign by Sharron (Voice or Text — Free & Pro) */}
      <section className="bz-card bg-bz-surface border border-bz-border overflow-hidden">
        <button
          type="button"
          aria-expanded={themeDrawerOpen}
          onClick={() => setThemeDrawerOpen((prev) => !prev)}
          className="w-full min-h-[54px] px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-bz-surface-alt transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Wand2 className="w-4 h-4 text-bz-accent shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-bz-text truncate">
                Direct Theme Redesign (Voice or Text)
              </p>
              <p className="text-xs text-bz-muted truncate">
                Tell Sharron to restyle your layout, colors, or mood directly — no theme buttons needed
              </p>
            </div>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-bz-muted shrink-0 transition-transform ${
              themeDrawerOpen ? 'rotate-180 text-bz-accent' : ''
            }`}
          />
        </button>
        {themeDrawerOpen && (
          <div className="px-5 pb-5 pt-3 border-t border-bz-border">
            <SharronThemeStudioBar
              planTier={activeTier}
              actorId={firebaseUid}
              monthlyAiUsage={monthlyAiUsage}
              onRecordAiUsage={onRecordAiUsage}
              currentLayout={pageTheme}
              activeCustomTheme={activeCustomTheme}
              onApplyCustomTheme={onApplyCustomTheme}
              showToast={showToast}
            />
          </div>
        )}
      </section>

      {/* Status Summary Strip & Monthly Fair-Use Readout */}
      <div className="p-4 bz-sub bg-bz-surface border border-bz-border space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5 font-semibold text-bz-text">
              <Bot className="w-4 h-4 text-bz-accent" />
              <span>
                Plan:{' '}
                <span className="font-mono text-bz-accent">
                  {proUnlocked ? 'PRO (Full Agent)' : 'FREE (Preview)'}
                </span>
              </span>
            </span>
            <span className="text-bz-muted font-mono">
              Permissions: {activePermissionCount}/4
            </span>
            <span className="text-bz-muted font-mono">
              Inbox: {activeCount} open
            </span>
            <span className="text-bz-muted font-mono">
              Auto Sign-In Briefing: {proUnlocked && switches.sharronEnabled ? 'ON' : 'OFF'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {!proUnlocked && (
              <button
                type="button"
                onClick={() => navigate('pro')}
                className="text-xs font-semibold text-bz-accent hover:underline whitespace-nowrap"
              >
                Upgrade to Pro
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('permissions')}
              className="text-xs font-semibold text-bz-text-sec hover:text-bz-accent whitespace-nowrap"
            >
              Manage permissions
            </button>
          </div>
        </div>

        <div className="pt-2.5 border-t border-bz-border flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-bz-muted tabular-nums">
          <span className="text-bz-text-sec">Month ({monthlyAiUsage.monthKey}):</span>
          <span>
            Chats &amp; Briefings {monthlyAiUsage.textCalls}/{limits.textCalls}
          </span>
          <span>
            Themes {monthlyAiUsage.themeRedesigns}/{limits.themeRedesigns}
          </span>
          <span>
            Voice{' '}
            {proUnlocked
              ? `${monthlyAiUsage.hdVoiceCalls}/${limits.hdVoiceCalls} HD (then Browser $0)`
              : 'Browser Voice ($0)'}
          </span>
          <span>
            Mic {proUnlocked ? `${monthlyAiUsage.transcribeCalls}/${limits.transcribeCalls}` : 'Pro only'}
          </span>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bz-ctrl bg-bz-surface border border-bz-border">
        {(
          [
            { id: 'inbox', label: `Opportunities (${activeCount})` },
            { id: 'agent', label: 'Ask Sharron' },
            { id: 'permissions', label: `Permissions (${activePermissionCount}/4)` },
            { id: 'ecosystem', label: 'SovranlyIP & Partners' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[38px] px-3.5 bz-ctrl text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-bz-accent text-bz-accent-fg'
                : 'text-bz-muted hover:text-bz-text'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Sign-In Notice for Guests on Member-Only Tabs */}
      {!isSignedIn && activeTab !== 'ecosystem' && (
        <section className="p-6 sm:p-8 bz-card bg-bz-surface border border-bz-border space-y-4">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-bz-accent shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <h2 className="font-display text-xl font-bold text-bz-text">
                Verified Member Sign-In Required
              </h2>
              <p className="text-sm text-bz-muted leading-relaxed max-w-2xl">
                Sharron operates strictly under your personal member permissions (all OFF by
                default on new accounts). Sign in with your verified Google account to grant
                permissions, receive sign-in opportunity briefings, and approve gig or EPK actions.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('auth')}
              className="min-h-[44px] px-5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-sm inline-flex items-center gap-2 transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Open Member Accounts</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ecosystem')}
              className="min-h-[44px] px-4 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text text-sm font-medium transition-colors"
            >
              Explore SovranlyIP & Partner Bridges
            </button>
          </div>
        </section>
      )}

      {/* TAB 1: OPPORTUNITIES INBOX */}
      {isSignedIn && activeTab === 'inbox' && (
        <div className="space-y-5">
          {briefingGreeting && (
            <div className="p-5 bz-card bg-bz-surface border border-bz-accent/60 flex items-start justify-between gap-3.5">
              <div className="flex items-start gap-3 min-w-0">
                <Sparkles className="w-5 h-5 text-bz-accent shrink-0 mt-0.5" />
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-mono text-bz-accent">Sharron Briefing Note</p>
                  <p className="text-sm text-bz-text leading-relaxed">{briefingGreeting}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  isSpeaking ? sharronVoice.stopSpeaking() : speakWithQuota(briefingGreeting)
                }
                aria-label="Listen to Sharron briefing"
                className="min-h-[36px] px-3 bz-ctrl bg-bz-input border border-bz-border hover:border-bz-accent text-xs font-mono text-bz-text inline-flex items-center gap-1.5 shrink-0 transition-colors"
              >
                <Volume2 className="w-3.5 h-3.5 text-bz-accent" />
                <span>{isSpeaking ? 'Stop' : 'Listen'}</span>
              </button>
            </div>
          )}

          {scanError && (
            <div className="p-4 bz-sub bg-bz-danger-bg border border-bz-danger-border flex flex-wrap items-center justify-between gap-3 text-xs text-bz-danger">
              <span>{scanError}</span>
              <button
                type="button"
                disabled={isScanning}
                onClick={() => void onScanOpportunities()}
                className="min-h-[34px] px-3 bz-ctrl bg-bz-surface border border-bz-danger-border text-bz-text font-semibold hover:border-bz-accent transition-colors"
              >
                Retry Scan
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 bz-ctrl bg-bz-surface border border-bz-border">
              {(
                [
                  { id: 'active', label: 'Open' },
                  { id: 'executed', label: 'Executed' },
                  { id: 'all', label: 'All' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setInboxFilter(f.id)}
                  className={`min-h-[34px] px-3 bz-ctrl text-xs font-semibold transition-colors ${
                    inboxFilter === f.id
                      ? 'bg-bz-inverted-bg text-bz-inverted-fg'
                      : 'text-bz-muted hover:text-bz-text'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {!switches.sharronEnabled && (
              <button
                type="button"
                onClick={() => void handleTogglePermission('sharronEnabled')}
                className="min-h-[38px] px-3.5 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-xs font-semibold text-bz-text inline-flex items-center gap-2 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-bz-accent" />
                <span>Turn ON Auto Sign-In Briefings</span>
              </button>
            )}
          </div>

          {filteredOpportunities.length === 0 ? (
            <section className="p-8 bz-card bg-bz-surface border border-bz-border text-center space-y-3">
              <Bot className="w-7 h-7 text-bz-accent mx-auto" />
              <h2 className="font-display text-lg font-bold text-bz-text">
                {inboxFilter === 'executed'
                  ? 'No executed actions yet'
                  : 'Your Sharron Opportunity Inbox is empty'}
              </h2>
              <p className="text-xs sm:text-sm text-bz-muted max-w-md mx-auto leading-relaxed">
                Click <strong className="text-bz-text">Scan Fresh Opportunities</strong> to have
                Sharron prepare tailored gig leads, EPK press targets, collab/POD ideas, and
                sovranlyIP.com IP checks for {BAND_PROFILE.name}.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => void onScanOpportunities()}
                  disabled={isScanning || isSuspended}
                  className="min-h-[44px] px-5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-sm inline-flex items-center gap-2 transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${isScanning ? 'animate-spin' : ''}`} />
                  <span>{isScanning ? 'Scanning...' : 'Run First Opportunity Scan'}</span>
                </button>
              </div>
            </section>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredOpportunities.map((item) => {
                const permitted = hasPermission(item.requiredPermission);
                const isExecuted = item.status === 'executed';
                const isBusy = executingId === item.id;
                const ipUrl =
                  item.actionType === 'propose_ip_protection'
                    ? buildSovranlyIpUrl({
                        band: BAND_PROFILE.name,
                        assetType: item.locationOrChannel,
                        title: item.targetEntity,
                      })
                    : null;

                return (
                  <article
                    key={item.id}
                    className={`p-5 sm:p-6 bz-card bg-bz-surface border space-y-4 ${
                      isExecuted ? 'border-bz-border opacity-85' : 'border-bz-border'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono">
                          <span className="text-bz-accent font-bold">
                            {categoryLabel(item.category)}
                          </span>
                          <span className="text-bz-muted">·</span>
                          <span className="text-bz-text-sec">{item.targetEntity}</span>
                          <span className="text-bz-muted">·</span>
                          <span className="text-bz-muted">{item.locationOrChannel}</span>
                          {item.proposedFee > 0 && (
                            <>
                              <span className="text-bz-muted">·</span>
                              <span className="text-bz-cash-text font-bold tabular-nums">
                                Est. {formatCurrency(item.proposedFee)}
                              </span>
                            </>
                          )}
                        </div>
                        <h2 className="font-display text-lg sm:text-xl font-bold text-bz-text">
                          {item.title}
                        </h2>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 text-xs font-mono">
                        {isExecuted ? (
                          <span className="text-bz-cash-text inline-flex items-center gap-1 font-semibold">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Executed</span>
                          </span>
                        ) : (
                          <span
                            className={
                              item.priority === 'high' ? 'text-bz-accent font-bold' : 'text-bz-muted'
                            }
                          >
                            {item.priority.toUpperCase()}
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-bz-text-sec leading-relaxed">{item.summary}</p>

                    {/* Prepared Outreach / Execution Draft */}
                    <div className="p-3.5 bz-sub bg-bz-input border border-bz-border space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-bz-muted">
                          Sharron Prepared Draft
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyDraft(item.draftText, item.title)}
                          className="text-xs font-medium text-bz-accent hover:underline inline-flex items-center gap-1"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </button>
                      </div>
                      <p className="text-xs text-bz-text-sec leading-relaxed whitespace-pre-line">
                        {item.draftText}
                      </p>
                    </div>

                    {/* Permission & Action Controls */}
                    <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs font-mono text-bz-muted">
                        Requires:{' '}
                        <span className={permitted ? 'text-bz-accent' : 'text-bz-warn'}>
                          {permissionLabel(item.requiredPermission)} ({permitted ? 'ON' : 'OFF'})
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {ipUrl && (
                          <a
                            href={ipUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[40px] px-3.5 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                          >
                            <span>Open sovranlyIP.com</span>
                            <ExternalLink className="w-3.5 h-3.5 text-bz-accent" />
                          </a>
                        )}

                        {!isExecuted && !permitted && (
                          <button
                            type="button"
                            disabled={togglingKey === item.requiredPermission || isSuspended}
                            onClick={() => void handleTogglePermission(item.requiredPermission)}
                            className="min-h-[40px] px-3.5 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                          >
                            <Lock className="w-3.5 h-3.5 text-bz-accent" />
                            <span>
                              Grant {permissionLabel(item.requiredPermission)}
                            </span>
                          </button>
                        )}

                        {!isExecuted && permitted && (
                          <button
                            type="button"
                            disabled={isBusy || isSuspended}
                            onClick={() => void handleRunExecute(item, item.id)}
                            className="min-h-[40px] px-4 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-xs inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{isBusy ? 'Executing...' : actionCtaLabel(item.actionType)}</span>
                          </button>
                        )}

                        {!isExecuted && (
                          <button
                            type="button"
                            onClick={() => void onDismissOpportunity(item.id)}
                            aria-label={`Dismiss ${item.title}`}
                            className="min-w-[40px] min-h-[40px] bz-ctrl bg-bz-input hover:bg-bz-btn border border-bz-border text-bz-muted hover:text-bz-danger flex items-center justify-center transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AGENTIC MANAGER CHAT CONSOLE */}
      {isSignedIn && activeTab === 'agent' && (
        !proUnlocked ? (
          <section className="p-6 sm:p-8 bz-card bg-bz-surface border border-bz-border space-y-4">
            <div className="flex items-start gap-3">
              <Lock className="w-5 h-5 text-bz-accent shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <p className="text-xs font-mono text-bz-accent">Bandlinkz Pro · Agentic Manager</p>
                <h2 className="font-display text-xl font-bold text-bz-text">
                  Unlock Sharron’s Interactive Agent Console
                </h2>
                <p className="text-sm text-bz-muted leading-relaxed max-w-2xl">
                  On the Free tier you can run 2-lead opportunity preview scans and use all
                  sovranlyIP.com bridges. Upgrade to Bandlinkz Pro ($19/mo or 14-day free trial) to
                  chat directly with Sharron, draft custom gig &amp; EPK tools, and execute approved
                  actions in one tap.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => navigate('pro')}
                className="min-h-[44px] px-5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-sm inline-flex items-center gap-2 transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>Compare Free vs. Pro</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('inbox')}
                className="min-h-[44px] px-4 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text text-sm font-medium transition-colors"
              >
                Back to Free Opportunity Preview
              </button>
            </div>
          </section>
        ) : (
        <div className="space-y-5">
          {/* Quick Command Prompts */}
          <div className="space-y-2">
            <p className="text-xs font-mono text-bz-muted">Quick Manager Requests</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={sendingChat}
                  onClick={() => void handleSendMessage(prompt)}
                  className="p-3.5 bz-sub bg-bz-surface border border-bz-border hover:border-bz-accent text-left text-xs text-bz-text-sec hover:text-bz-text transition-colors disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Conversation Thread */}
          <section className="p-5 sm:p-6 bz-card bg-bz-surface border border-bz-border space-y-5">
            {chatMessages.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <Bot className="w-7 h-7 text-bz-accent mx-auto" />
                <p className="font-display text-base font-bold text-bz-text">
                  Ask Sharron to book, pitch, or plan your next move
                </p>
                <p className="text-xs text-bz-muted max-w-md mx-auto leading-relaxed">
                  Sharron drafts gig inquiries, EPK emails, collab requests, POD merch checklists,
                  and sovranlyIP.com IP registration steps. Every action waits for your permission
                  and approval before executing.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-4 bz-sub border space-y-3 ${
                      msg.role === 'user'
                        ? 'bg-bz-input border-bz-border ml-4 sm:ml-12'
                        : 'bg-bz-surface-alt border-bz-border-strong mr-0 sm:mr-8'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className={msg.role === 'assistant' ? 'text-bz-accent font-bold' : 'text-bz-muted'}>
                        {msg.role === 'assistant' ? 'Sharron · AI Band Manager' : 'You'}
                      </span>
                      <div className="flex items-center gap-2">
                        {msg.role === 'assistant' && msg.text && (
                          <button
                            type="button"
                            onClick={() =>
                              isSpeaking ? sharronVoice.stopSpeaking() : speakWithQuota(msg.text)
                            }
                            className="text-bz-accent hover:underline inline-flex items-center gap-1"
                          >
                            <Volume2 className="w-3 h-3" />
                            <span>{isSpeaking ? 'Stop' : 'Speak'}</span>
                          </button>
                        )}
                        <span className="text-bz-muted">{msg.timeLabel}</span>
                      </div>
                    </div>
                    <p className="text-sm text-bz-text leading-relaxed whitespace-pre-line">
                      {msg.text}
                    </p>
                    {msg.themeUpdate && (
                      <div className="p-3 bz-sub bg-bz-input border border-bz-accent/50 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-bz-text">
                          <strong className="text-bz-accent font-mono">Theme Applied:</strong>{' '}
                          {msg.themeUpdate.themeName} ({msg.themeUpdate.baseLayout})
                        </span>
                        <button
                          type="button"
                          onClick={() => onApplyCustomTheme(null)}
                          className="font-mono text-[11px] text-bz-muted hover:text-bz-accent"
                        >
                          Reset default
                        </button>
                      </div>
                    )}

                    {/* Agentic Function-Call Action Proposals */}
                    {msg.proposedActions && msg.proposedActions.length > 0 && (
                      <div className="space-y-3 pt-2 border-t border-bz-border">
                        {msg.proposedActions.map((proposal, idx) => {
                          const permitted = hasPermission(proposal.requiredPermission);
                          const ipUrl =
                            proposal.actionType === 'propose_ip_protection'
                              ? buildSovranlyIpUrl({
                                  band: BAND_PROFILE.name,
                                  assetType: proposal.locationOrChannel,
                                  title: proposal.targetEntity,
                                })
                              : null;

                          return (
                            <div
                              key={`${msg.id}-act-${idx}`}
                              className="p-4 bz-sub bg-bz-surface border border-bz-accent/50 space-y-2.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-mono text-bz-accent font-bold">
                                  Proposed Action · {categoryLabel(proposal.category)}
                                </span>
                                {proposal.proposedFee > 0 && (
                                  <span className="text-xs font-mono text-bz-cash-text font-bold tabular-nums">
                                    Est. {formatCurrency(proposal.proposedFee)}
                                  </span>
                                )}
                              </div>
                              <p className="font-display text-base font-bold text-bz-text">
                                {proposal.title}
                              </p>
                              <p className="text-xs text-bz-text-sec leading-relaxed">
                                {proposal.summary}
                              </p>
                              <p className="p-3 bz-sub bg-bz-input border border-bz-border text-xs text-bz-muted whitespace-pre-line">
                                {proposal.draftText}
                              </p>

                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => void onSaveProposalToInbox(proposal)}
                                  className="min-h-[38px] px-3.5 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text text-xs font-semibold transition-colors"
                                >
                                  Save to Inbox
                                </button>

                                {permitted ? (
                                  <button
                                    type="button"
                                    disabled={executingId === proposal.title || isSuspended}
                                    onClick={() => void handleRunExecute(proposal)}
                                    className="min-h-[38px] px-4 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>{actionCtaLabel(proposal.actionType)}</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={togglingKey === proposal.requiredPermission || isSuspended}
                                    onClick={() =>
                                      void handleTogglePermission(proposal.requiredPermission)
                                    }
                                    className="min-h-[38px] px-3.5 bz-ctrl bg-bz-input hover:bg-bz-btn border border-bz-accent/60 text-bz-accent text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                                  >
                                    <Lock className="w-3.5 h-3.5" />
                                    <span>Grant {permissionLabel(proposal.requiredPermission)}</span>
                                  </button>
                                )}

                                {ipUrl && (
                                  <a
                                    href={ipUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="min-h-[38px] px-3.5 bz-ctrl bg-bz-input hover:bg-bz-btn border border-bz-border-strong text-bz-text text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                                  >
                                    <span>sovranlyIP.com</span>
                                    <ExternalLink className="w-3.5 h-3.5 text-bz-accent" />
                                  </a>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {chatError && (
              <p className="p-3 bz-sub bg-bz-danger-bg border border-bz-danger-border text-xs text-bz-danger">
                {chatError}
              </p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendMessage();
              }}
              className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-bz-border"
            >
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <button
                  type="button"
                  disabled={sendingChat || isTranscribingChat || isSuspended}
                  onClick={() => void handleToggleChatMic()}
                  aria-label={isRecordingChat ? 'Stop voice recording' : 'Speak to Sharron'}
                  className={`min-w-[46px] min-h-[46px] bz-ctrl border flex items-center justify-center shrink-0 transition-colors disabled:opacity-50 ${
                    isRecordingChat
                      ? 'bg-bz-danger text-white border-bz-danger animate-pulse'
                      : 'bg-bz-input border-bz-border hover:border-bz-accent text-bz-text'
                  }`}
                >
                  {isRecordingChat ? (
                    <Square className="w-4 h-4 fill-current" />
                  ) : (
                    <Mic className="w-4 h-4 text-bz-accent" />
                  )}
                </button>
                <input
                  type="text"
                  maxLength={1000}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  disabled={sendingChat || isTranscribingChat || isSuspended}
                  placeholder={
                    isRecordingChat
                      ? 'Listening... tap stop when done'
                      : isTranscribingChat
                        ? 'Transcribing your voice...'
                        : 'Speak or type — book a gig, pitch an EPK, or redesign your theme...'
                  }
                  className="flex-1 min-w-0 min-h-[46px] px-4 bz-ctrl bg-bz-input border border-bz-border text-sm text-bz-text focus:border-bz-accent focus:outline-none disabled:opacity-50"
                />
              </div>
              <button
                type="submit"
                disabled={sendingChat || isTranscribingChat || !chatInput.trim() || isSuspended}
                className="min-h-[46px] px-5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                <span>{sendingChat ? 'Thinking...' : 'Ask Sharron'}</span>
              </button>
            </form>
          </section>
        </div>
        )
      )}

      {/* TAB 3: GRANULAR PERMISSIONS & GUARDRAILS */}
      {isSignedIn && activeTab === 'permissions' && (
        <section className="p-6 bz-card bg-bz-surface border border-bz-border space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-bz-text">
                Sharron Agent Permissions
              </h2>
              <p className="text-xs text-bz-muted mt-0.5">
                Every permission starts OFF on new accounts. Sharron never executes an action
                without both the matching permission ON and your explicit approval click.
              </p>
            </div>
            <span className="text-xs font-mono text-bz-accent">Synced to Firestore</span>
          </div>

          <div className="divide-y divide-bz-border">
            {SHARRON_PERMISSIONS.map((perm) => {
              const isOn = switches[perm.key];
              const busy = togglingKey === perm.key;
              return (
                <div
                  key={perm.key}
                  className="py-4 first:pt-1 last:pb-1 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-bz-text">{perm.label}</p>
                    <p className="text-xs text-bz-muted mt-0.5 leading-relaxed">
                      {perm.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isOn}
                    disabled={busy || isSuspended}
                    onClick={() => void handleTogglePermission(perm.key)}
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
      )}

      {/* TAB 4: SOVRANLYIP.COM & EXPANSION ECOSYSTEM */}
      {activeTab === 'ecosystem' && (
        <div className="space-y-6">
          {/* Featured Sister-App Bridge: sovranlyIP.com (Creative Sovereignty LLC) */}
          <section className="p-6 sm:p-8 bz-card bg-bz-surface border border-bz-accent/60 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <p className="text-xs font-mono text-bz-accent">
                  Creative Sovereignty LLC · Ecosystem Bridge
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-bz-text">
                  Protect Your Masters, Splits & Merch Art on sovranlyIP.com
                </h2>
                <p className="text-sm text-bz-text-sec leading-relaxed">
                  Link Bandlinkz directly with your sister IP protection platform. Before you drop a
                  single, pitch an EPK, or launch a print-on-demand merch run, register ownership
                  records and band split sheets on <span className="font-mono text-bz-text">sovranlyIP.com</span>.
                </p>
              </div>
              <a
                href={sovranlyMainUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] px-5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Open sovranlyIP.com</span>
                <ArrowUpRight className="w-4 h-4" />
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-2 border-t border-bz-border">
              {[
                {
                  title: 'Track Masters & Splits',
                  detail: `Prepare ownership records for ${DISCOGRAPHY_TRACKS.length} catalog tracks and Smart Split percentages.`,
                  url: buildSovranlyIpUrl({
                    band: BAND_PROFILE.name,
                    assetType: 'master-and-splits',
                    title: DISCOGRAPHY_TRACKS[0]?.title ?? 'Band Catalog',
                  }),
                },
                {
                  title: 'Merch & Logo Artwork',
                  detail: 'Timestamp custom t-shirt designs and logos built in the Bandlinkz Cloud Canvas.',
                  url: buildSovranlyIpUrl({
                    band: BAND_PROFILE.name,
                    assetType: 'merch-artwork',
                    title: `${BAND_PROFILE.name} Merch Art`,
                  }),
                },
                {
                  title: 'EPK & Band Identity',
                  detail: 'Document official press photography, bio copy, and stage branding before press outreach.',
                  url: buildSovranlyIpUrl({
                    band: BAND_PROFILE.name,
                    assetType: 'band-identity',
                    title: `${BAND_PROFILE.name} EPK`,
                  }),
                },
              ].map((card) => (
                <a
                  key={card.title}
                  href={card.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-4 bz-sub bg-bz-input border border-bz-border hover:border-bz-accent flex flex-col justify-between gap-3 transition-colors group"
                >
                  <div className="space-y-1">
                    <p className="font-display text-sm font-bold text-bz-text group-hover:text-bz-accent transition-colors">
                      {card.title}
                    </p>
                    <p className="text-xs text-bz-muted leading-relaxed">{card.detail}</p>
                  </div>
                  <span className="text-xs font-mono text-bz-accent inline-flex items-center gap-1">
                    <span>Register on sovranlyIP.com</span>
                    <ExternalLink className="w-3 h-3" />
                  </span>
                </a>
              ))}
            </div>
          </section>

          {/* POD Merch & Digital Distribution Expansion Launchpad */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <section className="p-6 bz-card bg-bz-surface border border-bz-border flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-bz-accent">
                  <Package className="w-5 h-5" />
                  <span className="text-xs font-mono">Zero-Inventory Merch Fulfillment</span>
                </div>
                <h3 className="font-display text-xl font-bold text-bz-text">
                  Print-On-Demand (POD) Launch Workflow
                </h3>
                <p className="text-sm text-bz-muted leading-relaxed">
                  Design tees and logos inside Bandlinkz Cloud Canvas, export high-res PNG files,
                  and connect fulfillment providers like Printful or Printify so fans buy from your
                  Mini Shop without upfront screenprinting inventory costs.
                </p>
                <ul className="space-y-1.5 text-xs text-bz-text-sec">
                  <li>1. Design artwork in Cloud Storage & Design Canvas</li>
                  <li>2. Protect artwork ownership on sovranlyIP.com</li>
                  <li>3. Publish to Mini Shop with Cash App direct checkout</li>
                </ul>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate('cloud')}
                  className="min-h-[42px] px-4 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text text-xs font-semibold transition-colors"
                >
                  Open Design Canvas
                </button>
                <button
                  type="button"
                  onClick={() => navigate('shop')}
                  className="min-h-[42px] px-4 bz-ctrl bg-bz-input hover:bg-bz-btn border border-bz-border text-bz-text-sec text-xs font-semibold transition-colors"
                >
                  View Mini Shop
                </button>
              </div>
            </section>

            <section className="p-6 bz-card bg-bz-surface border border-bz-border flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-bz-accent">
                  <Radio className="w-5 h-5" />
                  <span className="text-xs font-mono">Independent Release & Touring</span>
                </div>
                <h3 className="font-display text-xl font-bold text-bz-text">
                  Digital Distribution & Press Sync
                </h3>
                <p className="text-sm text-bz-muted leading-relaxed">
                  Pair your digital distributor release dates with your Bandlinkz 30-second previews,
                  direct track purchases, {TOUR_SHOWS.length} scheduled tour stops, and Sharron's
                  targeted EPK press pitches.
                </p>
                <ul className="space-y-1.5 text-xs text-bz-text-sec">
                  <li>1. Finalize splits in Money Center & register on sovranlyIP.com</li>
                  <li>2. Stage 30-second song previews in Discography</li>
                  <li>3. Have Sharron draft EPK & venue pitches for release week</li>
                </ul>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate('epk')}
                  className="min-h-[42px] px-4 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5 text-bz-accent" />
                  <span>Open EPK</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('money')}
                  className="min-h-[42px] px-4 bz-ctrl bg-bz-input hover:bg-bz-btn border border-bz-border text-bz-text-sec text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Briefcase className="w-3.5 h-3.5 text-bz-accent" />
                  <span>Money Center</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('collab')}
                  className="min-h-[42px] px-4 bz-ctrl bg-bz-input hover:bg-bz-btn border border-bz-border text-bz-text-sec text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Handshake className="w-3.5 h-3.5 text-bz-accent" />
                  <span>Collab Hub</span>
                </button>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
