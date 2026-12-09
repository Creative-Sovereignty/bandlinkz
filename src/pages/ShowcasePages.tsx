import {
  ArrowRight,
  ChevronRight,
  Copy,
  Download,
  Pause,
  Play,
  Wand2,
} from 'lucide-react';
import { BAND_PROFILE, DISCOGRAPHY_TRACKS } from '../data/bandData';
import type {
  AuthSession,
  BandMember,
  CustomDomain,
  CustomThemeSpec,
  PageId,
  PageTheme,
  Track,
} from '../types';
import { copyTextSafe, formatSeconds } from '../utils/crypto';
import { HubCardDeck, type HubDeckGroup } from '../components/HubCardDeck';
import { SafeImage } from '../components/Media';

interface HomePageProps {
  navigate: (page: PageId, param?: string | null) => void;
  activeTrack: Track | null;
  isPlaying: boolean;
  elapsed: number;
  onToggleTrack: (track: Track) => void;
  authSession: AuthSession | null;
  proUnlocked: boolean;
  customDomains: CustomDomain[];
  members: BandMember[];
  pageTheme: PageTheme;
  activeCustomTheme: CustomThemeSpec | null;
  sharronOpenCount: number;
}

export function HomePage({
  navigate,
  activeTrack,
  isPlaying,
  elapsed,
  onToggleTrack,
  authSession,
  proUnlocked,
  customDomains,
  members,
  pageTheme,
  activeCustomTheme,
  sharronOpenCount,
}: HomePageProps) {
  const featured = DISCOGRAPHY_TRACKS[0];
  const isFeaturedPlaying = isPlaying && activeTrack?.id === featured.id;
  const primaryDomain = customDomains.find((d) => d.primary && d.verified)?.domain;

  const deckGroups: HubDeckGroup[] = [
    {
      id: 'explore',
      label: 'Explore',
      cards: [
        {
          id: 'discography',
          page: 'discography',
          kicker: 'Listen',
          title: 'Discography & 30s Previews',
          subtitle: 'Stream 30-second song previews and purchase tracks directly from the band.',
          meta: '4 Tracks · Direct WAV/MP3',
          ctaLabel: 'Open Discography',
          highlight: true,
        },
        {
          id: 'tour',
          page: 'tour',
          kicker: 'Live Shows',
          title: 'Tour Dates & Tickets',
          subtitle: 'Upcoming live dates with 1-tap calendar save and direct venue ticket links.',
          meta: '5 Upcoming Shows',
          ctaLabel: 'View Tour Dates',
        },
        {
          id: 'shop',
          page: 'shop',
          kicker: 'Direct Merch',
          title: 'Merch & Music Mini Shop',
          subtitle: 'Vinyl, cassettes, tees, and hoodies with direct Cash App checkout and 0% cut.',
          meta: BAND_PROFILE.cashtag,
          ctaLabel: 'Open Mini Shop',
        },
        {
          id: 'about',
          page: 'about',
          kicker: 'Story',
          title: 'About the Band',
          subtitle: 'Stage photography, Portland origin story, sonic influences, and band manifesto.',
          meta: BAND_PROFILE.about.formed,
          ctaLabel: 'Read Bio',
        },
        {
          id: 'members',
          page: 'members',
          kicker: 'Roster',
          title: 'Members & Equipment Rigs',
          subtitle: 'Individual studio portraits, member bios, and full stage & amp gear lists.',
          meta: `${members.length} Band Profiles`,
          ctaLabel: 'Meet the Band',
        },
        {
          id: 'collab',
          page: 'collab',
          kicker: 'Collaborate',
          title: 'Collab with the Band',
          subtitle: 'Pitch guest features, remixes, split releases, or shared live bills.',
          meta: 'Open Intake',
          ctaLabel: 'Pitch a Collab',
        },
        {
          id: 'epk',
          page: 'epk',
          kicker: 'Press & Booking',
          title: 'Electric Press Kit',
          subtitle: 'Copyable official press bio, selected pull quotes, stage plot, and booking contacts.',
          meta: 'Exportable EPK',
          ctaLabel: 'Open Press Kit',
        },
      ],
    },
    {
      id: 'roster',
      label: 'Lineup',
      cards: members.map((member) => {
        const gearCount = member.equipment.reduce((acc, g) => acc + g.items.length, 0);
        return {
          id: member.id,
          page: 'member-detail' as PageId,
          param: member.id,
          kicker: member.position,
          title: member.name,
          subtitle: member.bio,
          meta: `${gearCount} gear items · ${member.cashtag}`,
          ctaLabel: 'View Rig',
          image: member.photo,
        };
      }),
    },
    {
      id: 'studio',
      label: 'Studio',
      cards: [
        {
          id: 'sharron',
          page: 'sharron',
          kicker: 'AI Band Manager',
          title: 'Sharron · AI Manager',
          subtitle:
            'Permission-gated gig leads, EPK pitches, direct theme redesigns, and sovranlyIP.com bridges.',
          meta: sharronOpenCount > 0 ? `${sharronOpenCount} Open Leads` : proUnlocked ? 'Pro Voice + Chat' : 'Free Preview',
          ctaLabel: 'Open Sharron',
          highlight: true,
        },
        {
          id: 'money',
          page: 'money',
          kicker: 'Treasury',
          title: 'Money Center & Smart Splits',
          subtitle: 'Member percentage contracts, venue gig invoicing, expense payouts, and CSV ledger.',
          meta: proUnlocked ? 'Unlocked · Pro' : 'Bandlinkz Pro',
          ctaLabel: 'Open Money Center',
        },
        {
          id: 'cloud',
          page: 'cloud',
          kicker: 'Merch Studio',
          title: 'Cloud Storage & Design Canvas',
          subtitle: 'Design logos and tour tees in the browser, export for POD, and publish to shop.',
          meta: proUnlocked ? '50 GB · Unlocked' : 'Bandlinkz Pro',
          ctaLabel: 'Open Canvas',
        },
        {
          id: 'domains',
          page: 'domains',
          kicker: 'Routing & SSL',
          title: 'Custom Domain',
          subtitle: primaryDomain
            ? `Connected to ${primaryDomain} with automatic TLS certificates.`
            : 'Map your own .band or .com domain directly to your Bandlinkz hub.',
          meta: proUnlocked ? 'DNS & SSL' : 'Bandlinkz Pro',
          ctaLabel: 'Manage Domain',
        },
        {
          id: 'auth',
          page: 'auth',
          kicker: 'Access Control',
          title: 'Secure Member Accounts',
          subtitle: authSession
            ? `Signed in as ${authSession.name} (${authSession.role} · ${authSession.status}).`
            : 'Verified Google sign-in, all-OFF permission defaults, payout vault, and audit log.',
          meta: authSession ? authSession.role : 'Sign In',
          ctaLabel: authSession ? 'Open Account' : 'Sign In',
        },
      ],
    },
  ];

  const studioFooterAction = {
    label: proUnlocked ? 'Manage Pro Plan →' : 'Compare Free vs. Pro ($19/mo) →',
    onClick: () => navigate('pro'),
  };

  // LAYOUT 2: MINIMAL EDITORIAL (Centered Magazine Monograph + Tap-to-Rotate Card Stack)
  if (pageTheme === 'editorial') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-28 space-y-8">
        {/* Editorial Masthead */}
        <header className="space-y-6">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <p className="text-xs font-mono text-bz-accent">
              {BAND_PROFILE.genreLine} · {BAND_PROFILE.location}
              {primaryDomain && proUnlocked ? ` · ${primaryDomain}` : ''}
            </p>
            <h1 className="font-display text-4xl sm:text-6xl font-bold text-bz-text tracking-tight leading-[1.04]">
              {BAND_PROFILE.name}
            </h1>
            <p className="text-sm sm:text-base text-bz-text-sec leading-relaxed">
              {BAND_PROFILE.about.headline} {BAND_PROFILE.releaseNotice}.
            </p>
          </div>

          <div className="bz-card bg-bz-surface border border-bz-border overflow-hidden">
            <div className="aspect-[16/8] w-full overflow-hidden">
              <SafeImage
                src={BAND_PROFILE.heroImage}
                alt={`${BAND_PROFILE.name} performing live on stage`}
                className="w-full h-full object-cover"
              />
            </div>
            <button
              type="button"
              onClick={() => onToggleTrack(featured)}
              className="w-full min-h-[60px] px-5 py-3.5 bg-bz-surface hover:bg-bz-surface-alt border-t border-bz-border flex items-center justify-between gap-4 text-left transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-10 h-10 bz-ctrl bg-bz-accent text-bz-accent-fg flex items-center justify-center shrink-0">
                  {isFeaturedPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-mono text-bz-accent">
                    {isFeaturedPlaying ? 'Playing 30s single preview' : 'Listen · 30-second single preview'}
                  </p>
                  <p className="font-display text-base font-bold text-bz-text truncate">
                    {featured.title} · {featured.release}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                {isFeaturedPlaying && (
                  <span className="flex items-end gap-0.5 h-3.5" aria-hidden="true">
                    <span className="w-1 h-full bg-bz-accent eq-bar-1" />
                    <span className="w-1 h-full bg-bz-accent eq-bar-2" />
                    <span className="w-1 h-full bg-bz-accent eq-bar-3" />
                  </span>
                )}
                <span className="font-mono text-xs text-bz-muted tabular-nums">
                  {isFeaturedPlaying ? formatSeconds(elapsed) : '0:30'}
                </span>
              </div>
            </button>
          </div>
        </header>

        {/* Tap-to-Rotate Hub Card Deck */}
        <section aria-label="Artist hub card deck">
          <HubCardDeck
            groups={deckGroups}
            pageTheme={pageTheme}
            onOpenPage={navigate}
            footerAction={studioFooterAction}
          />
        </section>

        <div className="flex items-center justify-between gap-3 pt-1 text-xs text-bz-muted">
          <span className="font-mono truncate">
            {activeCustomTheme ? `Styled by Sharron · ${activeCustomTheme.themeName}` : BAND_PROFILE.handle}
          </span>
          <button
            type="button"
            onClick={() => navigate('sharron')}
            className="text-bz-accent hover:underline font-medium inline-flex items-center gap-1.5 shrink-0"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Ask Sharron to redesign</span>
          </button>
        </div>
      </div>
    );
  }

  // LAYOUT 3: HIGH-CONTRAST ZINE (Full-Width Brutalist Poster Banner + Tap-to-Rotate Card Stack)
  if (pageTheme === 'zine') {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-28 space-y-6">
        {/* Full-Width Brutalist Gig-Poster Hero */}
        <section className="bz-card-accent bg-bz-surface border-bz-border-strong grid grid-cols-1 lg:grid-cols-12 items-stretch overflow-hidden">
          <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6 border-b-2 lg:border-b-0 lg:border-r-2 border-bz-border">
            <div className="space-y-3">
              <p className="font-mono text-xs font-bold text-bz-accent">
                BANDLINKZ ISSUE · {BAND_PROFILE.location}
                {primaryDomain && proUnlocked ? ` · ${primaryDomain}` : ''}
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-bz-text tracking-tight leading-[0.98] uppercase">
                {BAND_PROFILE.name}
              </h1>
              <p className="text-sm text-bz-text-sec leading-relaxed">
                {BAND_PROFILE.about.headline} {BAND_PROFILE.releaseNotice}.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onToggleTrack(featured)}
              className="w-full min-h-[56px] px-4 py-3 bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg flex items-center justify-between gap-3 text-left transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                {isFeaturedPlaying ? (
                  <Pause className="w-5 h-5 fill-current shrink-0" />
                ) : (
                  <Play className="w-5 h-5 fill-current shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="font-mono text-[11px] font-bold uppercase">
                    {isFeaturedPlaying ? 'Spinning 30s Cut' : 'Play 30s Single Cut'}
                  </p>
                  <p className="font-display text-base font-extrabold truncate">
                    {featured.title}
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs font-bold tabular-nums shrink-0">
                {isFeaturedPlaying ? formatSeconds(elapsed) : '0:30'}
              </span>
            </button>
          </div>

          <div className="lg:col-span-6 relative min-h-[240px] lg:min-h-full overflow-hidden">
            <SafeImage
              src={BAND_PROFILE.heroImage}
              alt={`${BAND_PROFILE.name} performing live on stage`}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-2 text-xs font-mono text-white">
              <span>{BAND_PROFILE.genreLine}</span>
              <span className="text-bz-accent font-bold">{BAND_PROFILE.cashtag}</span>
            </div>
          </div>
        </section>

        {/* Tap-to-Rotate Hub Card Deck */}
        <section aria-label="Artist hub card deck">
          <HubCardDeck
            groups={deckGroups}
            pageTheme={pageTheme}
            onOpenPage={navigate}
            footerAction={studioFooterAction}
          />
        </section>

        <div className="flex items-center justify-between gap-3 text-xs font-mono text-bz-muted">
          <span className="truncate">
            {activeCustomTheme ? `SHARRON THEME · ${activeCustomTheme.themeName}` : BAND_PROFILE.handle}
          </span>
          <button
            type="button"
            onClick={() => navigate('sharron')}
            className="text-bz-accent hover:underline font-bold inline-flex items-center gap-1.5 shrink-0"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Ask Sharron to redesign</span>
          </button>
        </div>
      </div>
    );
  }

  // LAYOUT 1 (DEFAULT): DARK STUDIO GRID (Minimalist Hero + Tap-to-Rotate Card Stack)
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-28">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left Column: Artist Focal Hero & 30-Second Preview */}
        <section className="lg:col-span-5 space-y-5 lg:sticky lg:top-8">
          <div className="bz-card overflow-hidden bg-bz-surface border border-bz-border">
            <div className="relative aspect-[16/10] sm:aspect-[16/11] w-full overflow-hidden">
              <SafeImage
                src={BAND_PROFILE.heroImage}
                alt={`${BAND_PROFILE.name} performing live on stage`}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex items-end gap-3.5">
                <SafeImage
                  src={BAND_PROFILE.avatarImage}
                  alt={`${BAND_PROFILE.name} album artwork`}
                  className="w-16 h-16 rounded-2xl object-cover border border-white/25 shrink-0 shadow-lg"
                />
                <div className="min-w-0">
                  <p className="text-xs font-mono text-bz-accent">
                    Bandlinkz {proUnlocked ? '· Pro' : ''}
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight leading-none mt-1">
                    {BAND_PROFILE.name}
                  </h1>
                </div>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <div className="text-xs sm:text-sm text-bz-muted flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>{BAND_PROFILE.genreLine}</span>
                <span aria-hidden="true">·</span>
                <span>{BAND_PROFILE.location}</span>
                {primaryDomain && proUnlocked && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-bz-text-sec">{primaryDomain}</span>
                  </>
                )}
              </div>

              <p className="text-sm text-bz-text-sec leading-relaxed">
                {BAND_PROFILE.about.headline} {BAND_PROFILE.releaseNotice}.
              </p>

              {/* Featured 30-Second Track Player Card */}
              <button
                type="button"
                onClick={() => onToggleTrack(featured)}
                className="w-full min-h-[64px] p-3.5 bz-sub bg-bz-input border border-bz-border hover:border-bz-accent transition-colors flex items-center justify-between gap-3 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 bz-ctrl flex items-center justify-center shrink-0 transition-colors ${
                      isFeaturedPlaying
                        ? 'bg-bz-accent text-bz-accent-fg'
                        : 'bg-bz-btn text-bz-accent'
                    }`}
                  >
                    {isFeaturedPlaying ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-bz-accent font-medium">
                      {isFeaturedPlaying ? 'Playing 30s preview' : 'Play 30-second single preview'}
                    </p>
                    <p className="text-sm font-semibold text-bz-text truncate">
                      {featured.title} · {featured.release}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 flex items-center gap-2">
                  {isFeaturedPlaying && (
                    <span className="flex items-end gap-0.5 h-3.5" aria-hidden="true">
                      <span className="w-1 h-full bg-bz-accent rounded-full eq-bar-1" />
                      <span className="w-1 h-full bg-bz-accent rounded-full eq-bar-2" />
                      <span className="w-1 h-full bg-bz-accent rounded-full eq-bar-3" />
                    </span>
                  )}
                  <span className="font-mono text-xs text-bz-muted tabular-nums">
                    {isFeaturedPlaying ? formatSeconds(elapsed) : '0:30'}
                  </span>
                </div>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 px-1 text-xs text-bz-muted">
            <span className="font-mono truncate">
              {activeCustomTheme ? `Styled by Sharron · ${activeCustomTheme.themeName}` : BAND_PROFILE.handle}
            </span>
            <button
              type="button"
              onClick={() => navigate('sharron')}
              className="text-bz-accent hover:underline font-medium inline-flex items-center gap-1.5 shrink-0"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Redesign with Sharron</span>
            </button>
          </div>
        </section>

        {/* Right Column: Sovranly Tap-to-Rotate Card Stack */}
        <section className="lg:col-span-7" aria-label="Artist hub card deck">
          <HubCardDeck
            groups={deckGroups}
            pageTheme={pageTheme}
            onOpenPage={navigate}
            footerAction={studioFooterAction}
          />
        </section>
      </div>
    </div>
  );
}

export function AboutPage({
  navigate,
  pageTheme,
}: {
  navigate: (page: PageId) => void;
  pageTheme: PageTheme;
}) {
  const { about } = BAND_PROFILE;

  if (pageTheme === 'editorial') {
    return (
      <article className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-28 space-y-8">
        <header className="text-center space-y-2 max-w-2xl mx-auto">
          <p className="text-xs font-mono text-bz-accent">About · {about.formed}</p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-bz-text tracking-tight">
            {BAND_PROFILE.name}
          </h1>
          <p className="text-sm text-bz-muted">{about.photoCaption}</p>
        </header>

        <figure className="bz-card overflow-hidden bg-bz-surface border border-bz-border">
          <div className="aspect-[16/8] w-full">
            <SafeImage
              src={about.photo}
              alt={`${BAND_PROFILE.name} performing live in Portland`}
              className="w-full h-full object-cover"
            />
          </div>
        </figure>

        <div className="max-w-[66ch] mx-auto space-y-6">
          <p className="font-display text-2xl sm:text-3xl font-bold text-bz-accent leading-snug">
            {about.headline}
          </p>
          <div className="space-y-4 text-base text-bz-text-sec leading-relaxed">
            {about.writeup.map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </div>
        </div>

        <aside className="pt-6 border-t border-bz-border-strong grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="space-y-1">
            <p className="text-xs font-mono text-bz-muted">Genres</p>
            <p className="text-sm text-bz-text font-medium">{about.genres.join(' · ')}</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-mono text-bz-muted">Origin</p>
            <p className="text-sm text-bz-text font-medium">{about.formed}</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-mono text-bz-muted">Influences</p>
            <p className="text-sm text-bz-text font-medium">{about.influences}</p>
          </div>
        </aside>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('members')}
            className="min-h-[44px] px-5 py-2.5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-sm inline-flex items-center gap-2 transition-colors"
          >
            <span>Meet Band Members</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate('epk')}
            className="min-h-[44px] px-5 py-2.5 bz-ctrl bg-bz-surface hover:bg-bz-surface-alt border border-bz-border-strong text-bz-text font-medium text-sm inline-flex items-center gap-2 transition-colors"
          >
            <span>Open Press Kit (EPK)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </article>
    );
  }

  if (pageTheme === 'zine') {
    return (
      <article className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <figure className="lg:col-span-5 bz-card-accent bg-bz-surface border-bz-border-strong overflow-hidden">
            <div className="aspect-[4/5] w-full overflow-hidden border-b-2 border-bz-border">
              <SafeImage
                src={about.photo}
                alt={`${BAND_PROFILE.name} performing live in Portland`}
                className="w-full h-full object-cover"
              />
            </div>
            <figcaption className="p-4 text-xs font-mono text-bz-muted">
              {about.photoCaption}
            </figcaption>
          </figure>

          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-2 border-b-2 border-bz-border pb-4">
              <p className="text-xs font-mono font-bold text-bz-accent uppercase">
                About · {about.formed}
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-bz-text uppercase tracking-tight">
                {BAND_PROFILE.name}
              </h1>
            </div>

            <p className="font-display text-xl sm:text-2xl font-bold text-bz-accent leading-snug">
              {about.headline}
            </p>

            <div className="space-y-4 text-base text-bz-text-sec leading-relaxed">
              {about.writeup.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>

            <div className="p-5 bz-card bg-bz-surface border-bz-border grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <p className="font-mono text-bz-accent font-bold">GENRES</p>
                <p className="text-bz-text mt-1">{about.genres.join(' / ')}</p>
              </div>
              <div>
                <p className="font-mono text-bz-accent font-bold">ORIGIN</p>
                <p className="text-bz-text mt-1">{about.formed}</p>
              </div>
              <div>
                <p className="font-mono text-bz-accent font-bold">INFLUENCES</p>
                <p className="text-bz-text mt-1">{about.influences}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('members')}
                className="min-h-[46px] px-5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-display font-extrabold text-sm inline-flex items-center gap-2 transition-colors"
              >
                <span>MEET BAND MEMBERS</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('epk')}
                className="min-h-[46px] px-5 bz-ctrl bg-bz-surface hover:bg-bz-btn-hover border-2 border-bz-border-strong text-bz-text font-display font-bold text-sm inline-flex items-center gap-2 transition-colors"
              >
                <span>PRESS KIT (EPK)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-28 space-y-8">
      {/* Full-Width Band Photo Showcase */}
      <figure className="bz-card overflow-hidden bg-bz-surface border border-bz-border">
        <div className="relative aspect-[16/10] sm:aspect-[16/8] w-full">
          <SafeImage
            src={about.photo}
            alt={`${BAND_PROFILE.name} performing live in Portland`}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
          <div className="absolute bottom-5 left-5 right-5 sm:bottom-8 sm:left-8 sm:right-8 space-y-2">
            <p className="text-xs font-mono text-bz-accent">About · {about.formed}</p>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
              {BAND_PROFILE.name}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-300">{about.photoCaption}</p>
          </div>
        </div>
      </figure>

      {/* Editorial Write-up & Metadata Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          <p className="font-display text-xl sm:text-2xl font-bold text-bz-accent leading-snug">
            {about.headline}
          </p>
          <div className="space-y-4 text-base text-bz-text-sec leading-relaxed max-w-[68ch]">
            {about.writeup.map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </div>
        </div>

        <aside className="lg:col-span-4 space-y-5 p-6 bz-sub bg-bz-surface border border-bz-border">
          <div className="space-y-1">
            <p className="text-xs text-bz-muted">Genres</p>
            <p className="text-sm text-bz-text font-medium">{about.genres.join(' · ')}</p>
          </div>
          <div className="border-t border-bz-border pt-4 space-y-1">
            <p className="text-xs text-bz-muted">Origin</p>
            <p className="text-sm text-bz-text font-medium">{about.formed}</p>
          </div>
          <div className="border-t border-bz-border pt-4 space-y-1">
            <p className="text-xs text-bz-muted">Influences</p>
            <p className="text-sm text-bz-text font-medium">{about.influences}</p>
          </div>

          <div className="border-t border-bz-border pt-4 space-y-2.5">
            <button
              type="button"
              onClick={() => navigate('members')}
              className="w-full min-h-[44px] px-4 py-2.5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-sm flex items-center justify-between transition-colors"
            >
              <span>Meet Band Members</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate('epk')}
              className="w-full min-h-[44px] px-4 py-2.5 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text font-medium text-sm flex items-center justify-between transition-colors"
            >
              <span>Open Press Kit (EPK)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </aside>
      </div>
    </article>
  );
}

export function MembersPage({
  members,
  navigate,
  pageTheme,
}: {
  members: BandMember[];
  navigate: (page: PageId, param?: string | null) => void;
  pageTheme: PageTheme;
}) {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-28 space-y-8">
      <div className="space-y-2 max-w-2xl">
        <p className="text-xs font-mono text-bz-accent">Lineup & Individual Gear Rigs</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-bz-text">
          Band Members
        </h1>
        <p className="text-sm sm:text-base text-bz-muted">
          Select any band member to open their personal page with studio portrait, bio, band
          position, and full instrument and amplifier list.
        </p>
      </div>

      {pageTheme === 'editorial' ? (
        /* Editorial 3-in-a-Row Monograph Gallery */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {members.map((member) => {
            const totalGear = member.equipment.reduce((acc, g) => acc + g.items.length, 0);
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => navigate('member-detail', member.id)}
                className="group bz-card bg-bz-surface border border-bz-border hover:border-bz-accent overflow-hidden text-left flex flex-col transition-colors"
              >
                <div className="aspect-[4/5] w-full overflow-hidden bg-bz-surface-alt">
                  <SafeImage
                    src={member.photo}
                    alt={member.name}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-mono text-bz-accent">{member.position}</p>
                    <h2 className="font-display text-xl font-bold text-bz-text group-hover:text-bz-accent transition-colors">
                      {member.name}
                    </h2>
                    <p className="text-sm text-bz-muted line-clamp-3 leading-relaxed">
                      {member.bio}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-bz-border text-xs">
                    <span className="font-mono text-bz-muted">{totalGear} equipment items</span>
                    <span className="font-semibold text-bz-text group-hover:text-bz-accent inline-flex items-center gap-1 transition-colors">
                      View rig
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {members.map((member, idx) => {
            const totalGear = member.equipment.reduce((acc, g) => acc + g.items.length, 0);
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => navigate('member-detail', member.id)}
                className="group bz-card bg-bz-surface border border-bz-border hover:border-bz-accent overflow-hidden text-left flex flex-col sm:flex-row items-stretch transition-colors"
              >
                <div className="sm:w-44 aspect-[4/3] sm:aspect-auto shrink-0 overflow-hidden bg-bz-surface-alt">
                  <SafeImage
                    src={member.photo}
                    alt={member.name}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-mono text-bz-accent">
                      {pageTheme === 'zine' ? `0${idx + 1} / ` : ''}
                      {member.position}
                    </p>
                    <h2 className="font-display text-xl font-bold text-bz-text group-hover:text-bz-accent transition-colors">
                      {member.name}
                    </h2>
                    <p className="text-sm text-bz-muted line-clamp-3 leading-relaxed">
                      {member.bio}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-bz-border text-xs">
                    <span className="font-mono text-bz-muted">{totalGear} equipment items</span>
                    <span className="font-semibold text-bz-text group-hover:text-bz-accent inline-flex items-center gap-1 transition-colors">
                      View profile
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function MemberDetailPage({
  memberId,
  members,
  navigate,
}: {
  memberId: string | null;
  members: BandMember[];
  navigate: (page: PageId, param?: string | null) => void;
}) {
  const member = members.find((m) => m.id === memberId) ?? members[0];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-28 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Portrait & Identity */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bz-card overflow-hidden bg-bz-surface border border-bz-border">
            <div className="aspect-[3/4] w-full overflow-hidden">
              <SafeImage
                src={member.photo}
                alt={`${member.name} — ${member.position}`}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 space-y-1.5">
              <p className="text-xs font-mono text-bz-accent">{member.position}</p>
              <h1 className="font-display text-3xl font-extrabold text-bz-text">{member.name}</h1>
              <p className="text-xs font-mono text-bz-muted">
                {BAND_PROFILE.name} · {member.cashtag} · {member.wallet}
              </p>
            </div>
          </div>
        </div>

        {/* Right: Personal Bio & Categorized Equipment Rig */}
        <div className="lg:col-span-7 space-y-8">
          <section className="p-6 bz-card bg-bz-surface border border-bz-border space-y-4">
            <div className="flex items-center justify-between gap-2 text-xs font-mono text-bz-muted">
              <span>Personal Bio</span>
              <span>bandlinkz/{member.id}</span>
            </div>
            <p className="text-base text-bz-text-sec leading-relaxed">{member.bio}</p>
            <p className="text-sm italic text-bz-muted pt-3 border-t border-bz-border">
              “{member.quote}”
            </p>
          </section>

          <section className="space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-2xl font-bold text-bz-text">Equipment Used</h2>
              <span className="text-xs font-mono text-bz-muted">Live & Studio Rig</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {member.equipment.map((group) => (
                <div
                  key={group.category}
                  className="p-5 bz-sub bg-bz-surface-alt border border-bz-border space-y-3"
                >
                  <h3 className="text-xs font-mono font-semibold text-bz-accent">
                    {group.category}
                  </h3>
                  <ul className="space-y-2 text-sm text-bz-text-sec">
                    {group.items.map((gear) => (
                      <li key={gear} className="leading-snug">
                        {gear}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Other Members Switcher */}
      <section className="pt-6 border-t border-bz-border space-y-3">
        <h2 className="text-sm font-medium text-bz-muted">Other Band Members</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {members
            .filter((m) => m.id !== member.id)
            .map((other) => (
              <button
                key={other.id}
                type="button"
                onClick={() => navigate('member-detail', other.id)}
                className="min-h-[60px] p-3 bz-sub bg-bz-surface border border-bz-border hover:border-bz-accent flex items-center gap-3 text-left transition-colors"
              >
                <SafeImage
                  src={other.photo}
                  alt={other.name}
                  className="w-11 h-11 bz-ctrl object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-bz-text truncate">{other.name}</p>
                  <p className="text-xs text-bz-muted truncate">{other.position}</p>
                </div>
              </button>
            ))}
        </div>
      </section>
    </div>
  );
}

export function EpkPage({ showToast }: { showToast: (msg: string) => void }) {
  const { epk } = BAND_PROFILE;

  const copyText = (text: string, label: string) => {
    void copyTextSafe(text).then((ok) =>
      showToast(ok ? `${label} copied to clipboard` : 'Clipboard unavailable in this browser.'),
    );
  };

  const downloadPressSheet = () => {
    const content = [
      `${BAND_PROFILE.name.toUpperCase()} — ELECTRIC PRESS KIT`,
      `${BAND_PROFILE.genreLine} · ${BAND_PROFILE.location}`,
      '',
      'OFFICIAL PRESS BIO',
      epk.shortBio,
      '',
      'SELECTED PRESS',
      ...epk.pressQuotes.map((q) => `"${q.quote}" — ${q.reviewer}, ${q.outlet}`),
      '',
      'STAGE PLOT & TECH RIDER',
      ...epk.stagePlot.map((s, idx) => `${idx + 1}. ${s}`),
      '',
      `BOOKING: ${epk.contacts.booking}`,
      `PRESS: ${epk.contacts.press}`,
      `MANAGEMENT: ${epk.contacts.management}`,
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${BAND_PROFILE.name.replace(/\s+/g, '_')}_EPK.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('EPK press sheet downloaded');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-28 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-mono text-bz-accent">Press, Promoters & Booking</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-bz-text">
            Electric Press Kit
          </h1>
          <p className="text-sm text-bz-muted">
            Ready-to-publish copy, lineup overview, stage plot, and direct booking contacts.
          </p>
        </div>
        <button
          type="button"
          onClick={downloadPressSheet}
          className="min-h-[44px] px-5 py-2.5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>Export EPK Sheet</span>
        </button>
      </div>

      {/* 4-Column Factual EPK Overview Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {epk.quickFacts.map((fact) => (
          <div
            key={fact.label}
            className="p-5 bz-sub bg-bz-surface border border-bz-border space-y-1"
          >
            <p className="font-display text-2xl sm:text-3xl font-extrabold text-bz-text">
              {fact.value}
            </p>
            <p className="text-xs font-medium text-bz-text-sec">{fact.label}</p>
            <p className="text-xs text-bz-muted">{fact.note}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Official Copyable Press Bio */}
          <section className="p-6 bz-card bg-bz-surface border border-bz-border space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-bz-text">Official Press Bio</h2>
              <button
                type="button"
                onClick={() => copyText(epk.shortBio, 'Press bio')}
                className="min-h-[36px] px-3 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-xs font-medium text-bz-accent inline-flex items-center gap-1.5 transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy bio</span>
              </button>
            </div>
            <p className="text-sm sm:text-base text-bz-text-sec leading-relaxed">{epk.shortBio}</p>
          </section>

          {/* Attributable Press Quotes */}
          <section className="space-y-3">
            <h2 className="font-display text-lg font-bold text-bz-text">Selected Press</h2>
            <div className="space-y-3">
              {epk.pressQuotes.map((pq) => (
                <div
                  key={pq.outlet}
                  className="p-5 bz-sub bg-bz-surface-alt border border-bz-border space-y-2"
                >
                  <p className="text-sm sm:text-base text-bz-text leading-relaxed">“{pq.quote}”</p>
                  <p className="text-xs text-bz-muted">
                    {pq.reviewer} · <span className="text-bz-accent font-medium">{pq.outlet}</span>
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Column: Stage Plot & Contacts */}
        <div className="lg:col-span-5 space-y-6">
          <section className="p-6 bz-card bg-bz-surface border border-bz-border space-y-4">
            <h2 className="font-display text-lg font-bold text-bz-text">
              Stage Plot & Input Summary
            </h2>
            <ol className="space-y-2.5 text-sm text-bz-text-sec">
              {epk.stagePlot.map((line, i) => (
                <li key={i} className="flex gap-3">
                  <span className="font-mono text-xs text-bz-accent pt-0.5 tabular-nums">
                    0{i + 1}.
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="p-6 bz-card bg-bz-surface border border-bz-border space-y-3">
            <h2 className="font-display text-lg font-bold text-bz-text">Booking & Media Contact</h2>
            <button
              type="button"
              onClick={() => copyText(epk.contacts.booking, 'Booking email')}
              className="w-full min-h-[48px] px-4 py-3 bz-ctrl bg-bz-input border border-bz-border hover:border-bz-accent flex items-center justify-between gap-2 text-left transition-colors"
            >
              <div>
                <p className="text-[11px] text-bz-muted">Booking</p>
                <p className="text-sm font-mono text-bz-text">{epk.contacts.booking}</p>
              </div>
              <Copy className="w-4 h-4 text-bz-muted shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => copyText(epk.contacts.press, 'Press email')}
              className="w-full min-h-[48px] px-4 py-3 bz-ctrl bg-bz-input border border-bz-border hover:border-bz-accent flex items-center justify-between gap-2 text-left transition-colors"
            >
              <div>
                <p className="text-[11px] text-bz-muted">Press & Licensing</p>
                <p className="text-sm font-mono text-bz-text">{epk.contacts.press}</p>
              </div>
              <Copy className="w-4 h-4 text-bz-muted shrink-0" />
            </button>
            <p className="text-xs text-bz-muted pt-1">{epk.contacts.management}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
