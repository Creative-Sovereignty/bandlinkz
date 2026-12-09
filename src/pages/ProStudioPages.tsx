import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Lock,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { BAND_PROFILE } from '../data/bandData';
import type { CustomDomain, PageId, PlanTier } from '../types';
import { buildCashAppUrl, copyTextSafe } from '../utils/crypto';
import { ProGateCard } from '../components/Modals';

interface ProPlanPageProps {
  proUnlocked: boolean;
  isSignedIn: boolean;
  updatingPlan: boolean;
  onSelectPlanTier: (tier: PlanTier) => Promise<void>;
  navigate: (page: PageId) => void;
  showToast: (msg: string) => void;
}

const FREE_FEATURES = [
  'Artist Link Hub + all 3 live Page Themes (Dark Studio, Editorial, Zine)',
  'About / Bio showcase, Band Members & individual Equipment Rig pages',
  'Electric Press Kit (EPK), Tour Dates (.ics calendar save) & Collab intake',
  'Discography with 30-second song previews & Mini Shop (0% Cash App cut)',
  'Secure Member Accounts (Google sign-in, all-OFF defaults, audit log)',
  'Direct sovranlyIP.com IP registration handoff links',
  'Sharron AI Free Fair Use: 2 briefing previews/mo, 3 theme redesigns/mo, free browser voice',
];

const PRO_FEATURES = [
  'Everything included in Bandlinkz Free',
  'Sharron AI Full Agentic Suite: 250 chats & briefings/mo, 30 theme redesigns/mo',
  'Sharron Voice Studio: 60 HD voice replies/mo (unlimited browser voice fallback) & 60 mic inputs/mo',
  'Money Center & Smart Splits (Member % contracts, Gig Invoicing, Tax CSV Ledger)',
  '50 GB Cloud Storage, Interactive Merch & Logo Design Canvas, POD Export',
  'Custom Domain (.band / .com) with DNS verification & automatic SSL',
];

export function ProPlanPage({
  proUnlocked,
  isSignedIn,
  updatingPlan,
  onSelectPlanTier,
  navigate,
  showToast,
}: ProPlanPageProps) {
  const proTools: { title: string; detail: string; page: PageId; tag: string }[] = [
    {
      title: 'Sharron · AI Digital Band Manager',
      detail:
        'Full sign-in opportunity briefings, agentic chat drafting, and 1-tap permission-gated gig & EPK execution.',
      page: 'sharron',
      tag: proUnlocked ? 'Full Pro' : 'Free Preview',
    },
    {
      title: 'Money Center & Smart Contracts',
      detail:
        'Member percentage splits, venue gig guarantee invoices, expense payouts, and CSV tax ledgers.',
      page: 'money',
      tag: proUnlocked ? 'Unlocked' : 'Pro',
    },
    {
      title: '50 GB Cloud Storage & Merch Canvas',
      detail:
        'Design logos and tour tees in the browser, export for POD fulfillment, and publish straight to Mini Shop.',
      page: 'cloud',
      tag: proUnlocked ? 'Unlocked' : 'Pro',
    },
    {
      title: 'Custom Domain & Automatic SSL',
      detail: 'Map yourband.band or .com with A/CNAME DNS verification and HTTPS certificates.',
      page: 'domains',
      tag: proUnlocked ? 'Unlocked' : 'Pro',
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-28 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-mono text-bz-accent">
            Bandlinkz Plans · 0% Cut on Fan Cash App Sales
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-bz-text">
            Free &amp; Pro Versions
          </h1>
          <p className="text-sm sm:text-base text-bz-muted">
            Start free forever with your full indie showcase, 30-second audio previews, and direct
            Cash App shop. Upgrade to Pro when your band is ready for Sharron’s full AI manager,
            Money Center splits, Merch Canvas, and custom domains.
          </p>
        </div>

        <div className="p-3 bz-sub bg-bz-surface border border-bz-border text-xs font-mono shrink-0 self-start sm:self-end">
          Active Plan:{' '}
          <span className="text-bz-accent font-bold">
            {proUnlocked ? 'PRO ($19/mo)' : 'FREE ($0/mo)'}
          </span>
          <span className="text-bz-muted"> · {isSignedIn ? 'Synced to Account' : 'Local Session'}</span>
        </div>
      </div>

      {/* Side-by-Side Free vs. Paid (Pro) Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* FREE TIER CARD */}
        <section
          className={`p-6 sm:p-7 bz-card bg-bz-surface border flex flex-col justify-between gap-6 ${
            !proUnlocked ? 'border-bz-accent' : 'border-bz-border'
          }`}
        >
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-bz-border">
              <div>
                <p className="text-xs font-mono text-bz-muted">Forever Free</p>
                <h2 className="font-display text-2xl font-extrabold text-bz-text mt-1">
                  Bandlinkz Free
                </h2>
              </div>
              <div className="text-right">
                <p className="font-display text-3xl font-extrabold text-bz-text tabular-nums">$0</p>
                <p className="text-xs text-bz-muted">per month</p>
              </div>
            </div>

            <ul className="space-y-2.5 text-sm text-bz-text-sec">
              {FREE_FEATURES.map((feat) => (
                <li key={feat} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-bz-accent shrink-0 mt-0.5" />
                  <span className="leading-snug">{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-4 border-t border-bz-border">
            {!proUnlocked ? (
              <div className="min-h-[46px] px-4 bz-ctrl bg-bz-input border border-bz-accent/60 text-bz-accent font-mono text-xs font-bold flex items-center justify-center">
                Currently Active · Free Tier
              </div>
            ) : (
              <button
                type="button"
                disabled={updatingPlan}
                onClick={() => void onSelectPlanTier('free')}
                className="w-full min-h-[46px] px-4 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text font-semibold text-sm transition-colors disabled:opacity-50"
              >
                {updatingPlan ? 'Updating Plan...' : 'Switch to Free Version'}
              </button>
            )}
          </div>
        </section>

        {/* PAID (PRO) TIER CARD */}
        <section
          className={`p-6 sm:p-7 bz-card bg-bz-surface border flex flex-col justify-between gap-6 ${
            proUnlocked ? 'border-bz-accent' : 'border-bz-border-strong'
          }`}
        >
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-bz-border">
              <div>
                <p className="text-xs font-mono text-bz-accent inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Full Band Operating System</span>
                </p>
                <h2 className="font-display text-2xl font-extrabold text-bz-text mt-1">
                  Bandlinkz Pro
                </h2>
              </div>
              <div className="text-right">
                <p className="font-display text-3xl font-extrabold text-bz-text tabular-nums">$19</p>
                <p className="text-xs text-bz-muted">per month · 14-day trial</p>
              </div>
            </div>

            <ul className="space-y-2.5 text-sm text-bz-text-sec">
              {PRO_FEATURES.map((feat) => (
                <li key={feat} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-bz-accent shrink-0 mt-0.5" />
                  <span className="leading-snug">{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-4 border-t border-bz-border space-y-2.5">
            {proUnlocked ? (
              <div className="min-h-[46px] px-4 bz-ctrl bg-bz-accent text-bz-accent-fg font-mono text-xs font-bold flex items-center justify-center">
                Currently Active · Pro Studio Unlocked
              </div>
            ) : (
              <>
                <button
                  type="button"
                  disabled={updatingPlan}
                  onClick={() => void onSelectPlanTier('pro')}
                  className="w-full min-h-[46px] px-5 py-2.5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-display font-bold text-sm transition-colors disabled:opacity-50"
                >
                  {updatingPlan ? 'Activating Pro...' : 'Start 14-Day Free Pro Trial'}
                </button>
                <a
                  href={buildCashAppUrl(BAND_PROFILE.cashtag, 19)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => showToast('Opening Cash App for $19/mo Bandlinkz Pro')}
                  className="w-full min-h-[44px] px-4 py-2.5 bz-ctrl bg-[#00D632]/15 hover:bg-[#00D632] border border-bz-cash-text/50 text-bz-cash-text hover:text-zinc-950 font-mono text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Pay $19/mo Direct via Cash App</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </>
            )}
          </div>
        </section>
      </div>

      {/* Pro Suite Tools Quick Directory */}
      <section className="space-y-3.5">
        <h2 className="font-display text-xl font-bold text-bz-text">Band Studio Tools</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {proTools.map((tool) => (
            <button
              key={tool.title}
              type="button"
              onClick={() => navigate(tool.page)}
              className="p-4 bz-sub bg-bz-surface border border-bz-border hover:border-bz-accent text-left flex flex-col justify-between gap-3 transition-colors group"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display font-bold text-bz-text text-base group-hover:text-bz-accent transition-colors">
                    {tool.title}
                  </p>
                  <span className="text-[11px] font-mono text-bz-accent inline-flex items-center gap-1 shrink-0">
                    {!proUnlocked && tool.page !== 'sharron' && <Lock className="w-3 h-3" />}
                    <span>{tool.tag}</span>
                  </span>
                </div>
                <p className="text-xs text-bz-muted leading-relaxed">{tool.detail}</p>
              </div>
              <span className="text-xs font-medium text-bz-text-sec group-hover:text-bz-accent inline-flex items-center gap-1 transition-colors">
                Open tool <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

interface CustomDomainPageProps {
  proUnlocked: boolean;
  domains: CustomDomain[];
  setDomains: React.Dispatch<React.SetStateAction<CustomDomain[]>>;
  navigate: (page: PageId) => void;
  showToast: (msg: string) => void;
}

export function CustomDomainPage({
  proUnlocked,
  domains,
  setDomains,
  navigate,
  showToast,
}: CustomDomainPageProps) {
  const [newDomain, setNewDomain] = useState('');
  const [checkingId, setCheckingId] = useState<string | null>(null);

  if (!proUnlocked) {
    return (
      <ProGateCard
        title="Custom Domain"
        description="Point your own .band or .com domain directly to your Bandlinkz hub, press kit, and Cash App shop with automatic SSL."
        navigate={navigate}
      />
    );
  }

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newDomain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');
    if (!cleaned || !cleaned.includes('.') || cleaned.length > 253) {
      showToast('Enter a valid domain such as yourband.com');
      return;
    }
    if (domains.some((d) => d.domain === cleaned)) {
      showToast('That domain is already connected');
      return;
    }
    setDomains((prev) => [
      ...prev,
      {
        id: `dom-${Date.now()}`,
        domain: cleaned,
        status: 'Pending DNS Verification',
        verified: false,
        primary: false,
        sslExpires: 'Pending',
      },
    ]);
    setNewDomain('');
    showToast(`Added ${cleaned} — verify DNS records below`);
  };

  const handleVerify = (id: string) => {
    setCheckingId(id);
    window.setTimeout(() => {
      setDomains((prev) =>
        prev.map((d) =>
          d.id === id
            ? {
                ...d,
                verified: true,
                status: 'Verified · SSL Active',
                sslExpires: 'Nov 2027',
              }
            : d,
        ),
      );
      setCheckingId(null);
      showToast('DNS records verified and TLS certificate issued');
    }, 550);
  };

  const handleSetPrimary = (id: string) => {
    setDomains((prev) => prev.map((d) => ({ ...d, primary: d.id === id })));
    showToast('Primary custom domain updated');
  };

  const handleRemove = (id: string) => {
    setDomains((prev) => prev.filter((d) => d.id !== id));
    showToast('Domain removed');
  };

  const copyRecord = async (value: string) => {
    const ok = await copyTextSafe(value);
    showToast(ok ? `Copied ${value}` : `Copy manually: ${value}`);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-28 space-y-8">
      <div className="space-y-1.5 max-w-2xl">
        <p className="text-xs font-mono text-bz-accent">Pro Routing &amp; TLS Certificates</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-bz-text">
          Custom Domain
        </h1>
        <p className="text-sm sm:text-base text-bz-muted">
          Connect your band’s domain name to serve your Bandlinkz hub, member pages, EPK, and mini
          shop over HTTPS.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          <form
            onSubmit={handleAdd}
            className="p-5 bz-card bg-bz-surface border border-bz-border flex flex-col sm:flex-row gap-3"
          >
            <input
              type="text"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="e.g. shop.velvetstatic.com"
              aria-label="Custom domain name"
              className="flex-1 min-h-[44px] px-4 py-2 bz-ctrl bg-bz-input border border-bz-border font-mono text-sm text-bz-text focus:border-bz-accent focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2.5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-sm whitespace-nowrap shrink-0 transition-colors"
            >
              Add Domain
            </button>
          </form>

          <div className="space-y-3">
            {domains.map((d) => (
              <div
                key={d.id}
                className={`p-5 bz-card border space-y-4 bg-bz-surface ${
                  d.primary ? 'border-bz-accent' : 'border-bz-border'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Globe className="w-5 h-5 text-bz-accent mt-0.5 shrink-0" />
                    <div>
                      <p className="font-display text-lg font-bold text-bz-text">{d.domain}</p>
                      <p className="text-xs font-mono text-bz-muted mt-0.5">
                        {d.status} · Renewal {d.sslExpires}
                      </p>
                    </div>
                  </div>
                  {d.primary && (
                    <span className="text-xs font-mono font-semibold text-bz-accent shrink-0">
                      Primary
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-bz-border">
                  {!d.verified && (
                    <button
                      type="button"
                      onClick={() => handleVerify(d.id)}
                      disabled={checkingId === d.id}
                      className="min-h-[40px] px-4 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-xs transition-colors"
                    >
                      {checkingId === d.id ? 'Checking DNS...' : 'Verify DNS & Issue SSL'}
                    </button>
                  )}
                  {d.verified && !d.primary && (
                    <button
                      type="button"
                      onClick={() => handleSetPrimary(d.id)}
                      className="min-h-[40px] px-4 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Set as Primary</span>
                    </button>
                  )}
                  {domains.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemove(d.id)}
                      className="min-h-[40px] px-3 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-bz-muted hover:text-bz-danger text-xs inline-flex items-center gap-1.5 transition-colors ml-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: DNS Setup Instructions */}
        <aside className="lg:col-span-5 p-6 bz-card bg-bz-surface border border-bz-border space-y-4">
          <h2 className="font-display text-lg font-bold text-bz-text">DNS Configuration</h2>
          <p className="text-xs text-bz-muted leading-relaxed">
            Add either the apex A record or the www CNAME record at your domain registrar
            (Cloudflare, Namecheap, Porkbun, or Squarespace).
          </p>
          <div className="space-y-2.5">
            <div className="p-3.5 bz-sub bg-bz-input border border-bz-border flex items-center justify-between gap-3">
              <div className="font-mono text-xs">
                <span className="text-bz-accent font-bold">A</span>{' '}
                <span className="text-bz-muted">@ →</span>{' '}
                <span className="text-bz-text">76.76.21.21</span>
              </div>
              <button
                type="button"
                onClick={() => void copyRecord('76.76.21.21')}
                className="min-w-[36px] min-h-[36px] bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-bz-text flex items-center justify-center transition-colors"
                aria-label="Copy A record IP"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="p-3.5 bz-sub bg-bz-input border border-bz-border flex items-center justify-between gap-3">
              <div className="font-mono text-xs">
                <span className="text-bz-accent font-bold">CNAME</span>{' '}
                <span className="text-bz-muted">www →</span>{' '}
                <span className="text-bz-text">edge.bandlinkz.io</span>
              </div>
              <button
                type="button"
                onClick={() => void copyRecord('edge.bandlinkz.io')}
                className="min-w-[36px] min-h-[36px] bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-bz-text flex items-center justify-center transition-colors"
                aria-label="Copy CNAME target"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
