import { useState } from 'react';
import {
  Bot,
  Calendar,
  ChevronDown,
  ChevronRight,
  Cloud,
  CreditCard,
  Disc3,
  FileText,
  Globe,
  Handshake,
  HelpCircle,
  Home,
  Info,
  Menu,
  Pause,
  Play,
  Shield,
  ShoppingBag,
  Sparkles,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { BAND_PROFILE } from '../data/bandData';
import type {
  AuthSession,
  BandMember,
  CartItem,
  CustomThemeSpec,
  NavEntry,
  PageId,
  PageTheme,
  Track,
} from '../types';
import type { AiMonthlyUsage, AiUsageBucket } from '../utils/aiQuotas';
import { formatCurrency, formatSeconds } from '../utils/crypto';
import { SafeImage } from './Media';
import { SharronThemeStudioBar } from './SharronThemeStudioBar';

interface BottomNavFooterProps {
  currentView: NavEntry;
  canGoBack: boolean;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  onGoBack: () => void;
  onNavigate: (page: PageId, param?: string | null) => void;
  activeTrack: Track | null;
  isPlaying: boolean;
  elapsed: number;
  onToggleTrack: (track: Track) => void;
  cart: CartItem[];
  onOpenCart: () => void;
  proUnlocked: boolean;
  authSession: AuthSession | null;
  members: BandMember[];
  pageTheme: PageTheme;
  activeCustomTheme: CustomThemeSpec | null;
  onApplyCustomTheme: (spec: CustomThemeSpec | null) => void;
  onOpenGettingStarted: () => void;
  sharronOpenCount: number;
  monthlyAiUsage: AiMonthlyUsage;
  onRecordAiUsage: (bucket: AiUsageBucket) => void;
  showToast: (msg: string) => void;
}

const PAGE_LABELS: Record<PageId, string> = {
  home: 'Link Hub',
  about: 'About',
  members: 'Members',
  'member-detail': 'Member Rig',
  epk: 'Press Kit',
  discography: 'Discography',
  tour: 'Tour Dates',
  collab: 'Collab',
  shop: 'Mini Shop',
  pro: 'Pro Plan',
  domains: 'Custom Domain',
  cloud: 'Cloud & Canvas',
  money: 'Money Center',
  sharron: 'Sharron AI',
  auth: 'Member Accounts',
};

type MenuSectionId = 'showcase' | 'roster' | 'studio' | 'theme';

export function BottomNavFooter({
  currentView,
  canGoBack,
  menuOpen,
  setMenuOpen,
  onGoBack,
  onNavigate,
  activeTrack,
  isPlaying,
  elapsed,
  onToggleTrack,
  cart,
  onOpenCart,
  proUnlocked,
  authSession,
  members,
  pageTheme,
  activeCustomTheme,
  onApplyCustomTheme,
  onOpenGettingStarted,
  sharronOpenCount,
  monthlyAiUsage,
  onRecordAiUsage,
  showToast,
}: BottomNavFooterProps) {
  const [openSection, setOpenSection] = useState<MenuSectionId>('showcase');
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  const cartTotal = cart.reduce((s, i) => s + i.price * i.qty, 0);

  const showcaseNav: { page: PageId; label: string; icon: typeof Home }[] = [
    { page: 'home', label: 'Link Hub', icon: Home },
    { page: 'about', label: 'About / Bio', icon: Info },
    { page: 'members', label: 'Band Members', icon: Users },
    { page: 'discography', label: 'Discography (30s)', icon: Disc3 },
    { page: 'tour', label: 'Tour Dates', icon: Calendar },
    { page: 'collab', label: 'Collab Pitch', icon: Handshake },
    { page: 'epk', label: 'Press Kit (EPK)', icon: FileText },
    { page: 'shop', label: 'Mini Shop', icon: ShoppingBag },
  ];

  const studioNav: { page: PageId; label: string; icon: typeof Home; tag?: string }[] = [
    {
      page: 'sharron',
      label: 'Sharron (AI Manager)',
      icon: Bot,
      tag: sharronOpenCount > 0 ? `${sharronOpenCount} new` : 'Voice AI',
    },
    { page: 'money', label: 'Money Center', icon: CreditCard, tag: proUnlocked ? undefined : 'Pro' },
    { page: 'cloud', label: 'Cloud & Canvas', icon: Cloud, tag: proUnlocked ? undefined : 'Pro' },
    { page: 'domains', label: 'Custom Domain', icon: Globe, tag: proUnlocked ? undefined : 'Pro' },
    {
      page: 'auth',
      label: 'Member Accounts',
      icon: Shield,
      tag: authSession ? authSession.role : 'Sign In',
    },
    { page: 'pro', label: 'Free vs. Pro', icon: Sparkles, tag: proUnlocked ? 'Pro' : 'Free' },
  ];

  const toggleSection = (id: MenuSectionId) => {
    setOpenSection((prev) => (prev === id ? 'showcase' : id));
  };

  return (
    <>
      {/* Slide-up Minimalist Dropdown Navigation Drawer (Sovranly UI Protocol) */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-end justify-center"
          onClick={() => setMenuOpen(false)}
        >
          <nav
            aria-label="Bandlinkz full navigation"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-bz-surface-alt border-t border-x border-bz-border rounded-t-3xl px-5 sm:px-6 pt-3 pb-24 max-h-[82vh] overflow-y-auto shadow-2xl space-y-3"
          >
            <div className="w-10 h-1 bg-bz-border-strong rounded-full mx-auto" />

            <div className="flex items-center justify-between gap-2 border-b border-bz-border pb-3.5">
              <div className="min-w-0">
                <p className="text-[11px] font-mono text-bz-muted">Bandlinkz</p>
                <p className="font-display text-lg font-bold text-bz-text truncate">
                  {BAND_PROFILE.name}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenGettingStarted();
                  }}
                  className="min-h-[40px] px-3 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border text-bz-text text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-bz-accent" />
                  <span>Guide</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="min-w-[40px] min-h-[40px] bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-bz-text flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Dropdown 1: Artist Showcase */}
            <div className="bz-sub bg-bz-surface border border-bz-border overflow-hidden">
              <button
                type="button"
                aria-expanded={openSection === 'showcase'}
                onClick={() => toggleSection('showcase')}
                className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-bz-surface-alt transition-colors"
              >
                <span className="text-sm font-semibold text-bz-text">Explore Artist</span>
                <div className="flex items-center gap-2 text-xs font-mono text-bz-muted">
                  <span>{showcaseNav.length} pages</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${
                      openSection === 'showcase' ? 'rotate-180 text-bz-accent' : ''
                    }`}
                  />
                </div>
              </button>
              {openSection === 'showcase' && (
                <div className="px-3 pb-3 pt-1 grid grid-cols-2 gap-2 border-t border-bz-border">
                  {showcaseNav.map((item) => {
                    const Icon = item.icon;
                    const active = currentView.page === item.page;
                    return (
                      <button
                        key={item.page}
                        type="button"
                        onClick={() => onNavigate(item.page)}
                        className={`min-h-[44px] px-3 py-2.5 bz-ctrl border text-left flex items-center gap-2 transition-colors ${
                          active
                            ? 'bg-bz-accent text-bz-accent-fg border-bz-accent font-bold'
                            : 'bg-bz-input border-bz-border text-bz-text hover:border-bz-border-strong'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="text-xs font-medium truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Dropdown 2: Band Roster & Equipment Rigs */}
            <div className="bz-sub bg-bz-surface border border-bz-border overflow-hidden">
              <button
                type="button"
                aria-expanded={openSection === 'roster'}
                onClick={() => toggleSection('roster')}
                className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-bz-surface-alt transition-colors"
              >
                <span className="text-sm font-semibold text-bz-text">Members & Gear Rigs</span>
                <div className="flex items-center gap-2 text-xs font-mono text-bz-muted">
                  <span>{members.length} profiles</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${
                      openSection === 'roster' ? 'rotate-180 text-bz-accent' : ''
                    }`}
                  />
                </div>
              </button>
              {openSection === 'roster' && (
                <div className="px-3 pb-3 pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 border-t border-bz-border">
                  {members.map((member) => {
                    const active =
                      currentView.page === 'member-detail' && currentView.param === member.id;
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => onNavigate('member-detail', member.id)}
                        className={`min-h-[50px] px-3 py-2 bz-ctrl border flex items-center justify-between gap-3 text-left transition-colors ${
                          active
                            ? 'bg-bz-btn border-bz-accent text-bz-text'
                            : 'bg-bz-input border-bz-border text-bz-text hover:border-bz-border-strong'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <SafeImage
                            src={member.photo}
                            alt={member.name}
                            className="w-8 h-8 bz-ctrl object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{member.name}</p>
                            <p className="text-[11px] text-bz-muted truncate">{member.position}</p>
                          </div>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-bz-muted shrink-0" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Dropdown 3: Creator Studio, Sharron AI & Security */}
            <div className="bz-sub bg-bz-surface border border-bz-border overflow-hidden">
              <button
                type="button"
                aria-expanded={openSection === 'studio'}
                onClick={() => toggleSection('studio')}
                className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-bz-surface-alt transition-colors"
              >
                <span className="text-sm font-semibold text-bz-text">Studio, Sharron & Accounts</span>
                <div className="flex items-center gap-2 text-xs font-mono text-bz-muted">
                  <span>{proUnlocked ? 'Pro' : 'Free'}</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${
                      openSection === 'studio' ? 'rotate-180 text-bz-accent' : ''
                    }`}
                  />
                </div>
              </button>
              {openSection === 'studio' && (
                <div className="px-3 pb-3 pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 border-t border-bz-border">
                  {studioNav.map((item) => {
                    const Icon = item.icon;
                    const active = currentView.page === item.page;
                    return (
                      <button
                        key={item.page}
                        type="button"
                        onClick={() => onNavigate(item.page)}
                        className={`min-h-[44px] px-3 py-2 bz-ctrl border flex items-center justify-between gap-2 text-left transition-colors ${
                          active
                            ? 'bg-bz-accent text-bz-accent-fg border-bz-accent font-bold'
                            : 'bg-bz-input border-bz-border text-bz-text hover:border-bz-border-strong'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="text-xs font-medium truncate">{item.label}</span>
                        </div>
                        {item.tag && (
                          <span
                            className={`text-[11px] font-mono shrink-0 ${
                              active ? 'text-bz-accent-fg' : 'text-bz-muted'
                            }`}
                          >
                            {item.tag}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Dropdown 4: Sharron Direct Theme Redesign (Replaces Theme Buttons) */}
            <div className="bz-sub bg-bz-surface border border-bz-border overflow-hidden">
              <button
                type="button"
                aria-expanded={openSection === 'theme'}
                onClick={() => toggleSection('theme')}
                className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-bz-surface-alt transition-colors"
              >
                <span className="text-sm font-semibold text-bz-text inline-flex items-center gap-2">
                  <Wand2 className="w-4 h-4 text-bz-accent" />
                  <span>Ask Sharron to Redesign Theme</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-bz-muted transition-transform ${
                    openSection === 'theme' ? 'rotate-180 text-bz-accent' : ''
                  }`}
                />
              </button>
              {openSection === 'theme' && (
                <div className="px-4 pb-4 pt-3 border-t border-bz-border">
                  <SharronThemeStudioBar
                    planTier={proUnlocked ? 'pro' : 'free'}
                    actorId={authSession?.uid ?? null}
                    monthlyAiUsage={monthlyAiUsage}
                    onRecordAiUsage={onRecordAiUsage}
                    currentLayout={pageTheme}
                    activeCustomTheme={activeCustomTheme}
                    onApplyCustomTheme={onApplyCustomTheme}
                    showToast={showToast}
                    compact
                  />
                </div>
              )}
            </div>
          </nav>
        </div>
      )}

      {/* Persistent Bottom Footer Navigation Bar (Zero Top Nav in App) */}
      <footer
        className="fixed bottom-0 left-0 right-0 z-50 backdrop-blur-md border-t border-bz-border"
        style={{ backgroundColor: 'var(--bz-footer)' }}
      >
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          {/* Left: 🔙 Back Button */}
          <button
            type="button"
            onClick={onGoBack}
            disabled={!canGoBack}
            aria-label="Go back to previous page"
            className={`min-h-[44px] px-3.5 bz-ctrl border text-xs sm:text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              canGoBack
                ? 'bg-bz-surface border-bz-border-strong text-bz-text hover:border-bz-accent'
                : 'bg-bz-input border-bz-border text-bz-muted opacity-50 cursor-not-allowed'
            }`}
          >
            <span aria-hidden="true" className="text-base leading-none">
              🔙
            </span>
            <span>Back</span>
          </button>

          {/* Center: Live Playing Audio Control OR Current Page Context + Cart Trigger */}
          <div className="flex items-center justify-center gap-2 min-w-0 flex-1">
            {activeTrack && isPlaying ? (
              <div className="flex items-center gap-2 bg-bz-surface border border-bz-accent/60 bz-ctrl px-2.5 py-1.5 max-w-[230px] sm:max-w-xs min-w-0">
                <button
                  type="button"
                  onClick={() => onToggleTrack(activeTrack)}
                  aria-label="Pause 30 second preview"
                  className="w-7 h-7 bz-ctrl bg-bz-accent text-bz-accent-fg flex items-center justify-center shrink-0"
                >
                  <Pause className="w-3.5 h-3.5 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('discography')}
                  className="min-w-0 text-left"
                >
                  <p className="text-xs font-semibold text-bz-text truncate leading-tight">
                    {activeTrack.title}
                  </p>
                  <p className="font-mono text-[10px] text-bz-accent tabular-nums leading-tight">
                    {formatSeconds(elapsed)} / 0:30
                  </p>
                </button>
              </div>
            ) : activeTrack ? (
              <button
                type="button"
                onClick={() => onToggleTrack(activeTrack)}
                className="min-h-[40px] px-3 bz-ctrl bg-bz-surface border border-bz-border hover:border-bz-border-strong flex items-center gap-2 max-w-[210px] min-w-0 transition-colors"
              >
                <Play className="w-3.5 h-3.5 text-bz-accent shrink-0 fill-current" />
                <span className="text-xs text-bz-text-sec truncate">{activeTrack.title}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="min-h-[40px] px-3 text-xs sm:text-sm font-medium text-bz-muted hover:text-bz-text transition-colors truncate"
              >
                Bandlinkz · {PAGE_LABELS[currentView.page]}
              </button>
            )}

            {cartCount > 0 && (
              <button
                type="button"
                onClick={onOpenCart}
                className="min-h-[40px] px-3 bz-ctrl bg-[#00D632] hover:bg-[#00e838] text-zinc-950 font-mono text-xs font-bold tabular-nums whitespace-nowrap shrink-0 transition-colors"
              >
                Bag ({cartCount}) · {formatCurrency(cartTotal)}
              </button>
            )}
          </div>

          {/* Right: Hamburger Menu Trigger */}
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-expanded={menuOpen}
            aria-label="Toggle Bandlinkz navigation menu"
            className={`min-h-[44px] px-3.5 bz-ctrl border text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              menuOpen
                ? 'bg-bz-accent text-bz-accent-fg border-bz-accent'
                : 'bg-bz-surface border-bz-border-strong text-bz-text hover:border-bz-accent'
            }`}
          >
            <span>{menuOpen ? 'Close' : 'Menu'}</span>
            {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </footer>
    </>
  );
}
