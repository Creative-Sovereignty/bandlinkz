import { useState } from 'react';
import {
  CalendarPlus,
  Check,
  ExternalLink,
  MapPin,
  Music2,
  Send,
  Ticket,
} from 'lucide-react';
import { BAND_PROFILE, TOUR_SHOWS } from '../data/bandData';
import type { CollabRequest, TourShow } from '../types';

function formatIcsDateUtc(isoDate: string): string {
  const date = new Date(isoDate);
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function buildGoogleCalendarUrl(show: TourShow): string {
  const start = formatIcsDateUtc(show.startIso);
  const end = formatIcsDateUtc(show.endIso);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${BAND_PROFILE.name} Live at ${show.venue}`,
    dates: `${start}/${end}`,
    location: `${show.venue}, ${show.city}`,
    details: `${BAND_PROFILE.name} live show (${show.supportNote}). Tickets: ${show.ticketUrl}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function downloadShowIcs(show: TourShow): void {
  const dtStamp = formatIcsDateUtc(new Date().toISOString());
  const dtStart = formatIcsDateUtc(show.startIso);
  const dtEnd = formatIcsDateUtc(show.endIso);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Bandlinkz//Tour Dates//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${show.id}@velvetstatic.band`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(`${BAND_PROFILE.name} Live at ${show.venue}`)}`,
    `LOCATION:${escapeIcsText(`${show.venue}, ${show.city}`)}`,
    `DESCRIPTION:${escapeIcsText(`${BAND_PROFILE.name} — ${show.supportNote}. Doors ${show.doorsTime}. Tickets: ${show.ticketUrl}`)}`,
    `URL:${show.ticketUrl}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([lines], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${BAND_PROFILE.name.replace(/\s+/g, '_')}_${show.venue.replace(/\s+/g, '_')}.ics`;
  link.click();
  URL.revokeObjectURL(url);
}

interface TourDatesPageProps {
  showToast: (msg: string) => void;
}

export function TourDatesPage({ showToast }: TourDatesPageProps) {
  const [regionFilter, setRegionFilter] = useState<'All' | 'Pacific NW' | 'West Coast'>('All');
  const [savedShowIds, setSavedShowIds] = useState<string[]>([]);

  const visibleShows = TOUR_SHOWS.filter((show) =>
    regionFilter === 'All' ? true : show.region === regionFilter,
  );

  const handleSaveToCalendar = (show: TourShow) => {
    downloadShowIcs(show);
    setSavedShowIds((prev) => (prev.includes(show.id) ? prev : [...prev, show.id]));
    showToast(`Calendar invite downloaded for ${show.venue} (${show.dateDisplay})`);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-28 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-mono text-bz-accent">Analog Tape Tour · 2026–2027</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-bz-text">
            Tour Dates
          </h1>
          <p className="text-sm sm:text-base text-bz-muted">
            Upcoming live club and warehouse dates. Save any show directly to your mobile calendar
            or grab tickets before doors.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bz-ctrl bg-bz-surface border border-bz-border self-start">
          {(['All', 'Pacific NW', 'West Coast'] as const).map((region) => (
            <button
              key={region}
              type="button"
              onClick={() => setRegionFilter(region)}
              className={`min-h-[38px] px-3.5 bz-ctrl text-xs font-semibold transition-colors whitespace-nowrap ${
                regionFilter === region
                  ? 'bg-bz-accent text-bz-accent-fg'
                  : 'text-bz-muted hover:text-bz-text'
              }`}
            >
              {region}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3.5">
        {visibleShows.map((show) => {
          const isSaved = savedShowIds.includes(show.id);
          const isLow = show.status === 'Low Tickets';

          return (
            <article
              key={show.id}
              className="p-5 sm:p-6 bz-card bg-bz-surface border border-bz-border hover:border-bz-border-strong transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-5"
            >
              {/* Date + Venue + City */}
              <div className="flex items-start sm:items-center gap-4 sm:gap-5 min-w-0">
                <div className="w-16 sm:w-20 py-2.5 px-2 bz-sub bg-bz-input border border-bz-border text-center shrink-0">
                  <p className="font-mono text-[11px] font-semibold text-bz-accent">
                    {show.monthShort}
                  </p>
                  <p className="font-display text-2xl sm:text-3xl font-extrabold text-bz-text tabular-nums leading-none mt-0.5">
                    {show.dayNumber}
                  </p>
                  <p className="font-mono text-[10px] text-bz-muted mt-1">{show.weekday}</p>
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono text-bz-muted">
                    <span>{show.dateDisplay}</span>
                    <span aria-hidden="true">·</span>
                    <span>Doors {show.doorsTime}</span>
                    <span aria-hidden="true">·</span>
                    <span className={isLow ? 'text-bz-warn font-semibold' : 'text-bz-muted'}>
                      {show.status} · {show.priceLabel}
                    </span>
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-bz-text leading-tight">
                    {show.venue}
                  </h2>
                  <p className="text-sm text-bz-text-sec flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-bz-muted shrink-0" />
                    <span>{show.city}</span>
                    <span className="text-bz-muted" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-bz-muted truncate">{show.supportNote}</span>
                  </p>
                </div>
              </div>

              {/* Actions: Save the Date (.ics + Google Calendar) & Buy Tickets */}
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-bz-border">
                <button
                  type="button"
                  onClick={() => handleSaveToCalendar(show)}
                  className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2.5 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  {isSaved ? (
                    <Check className="w-4 h-4 text-bz-accent" />
                  ) : (
                    <CalendarPlus className="w-4 h-4 text-bz-accent" />
                  )}
                  <span>{isSaved ? 'Saved (.ics)' : 'Save the Date'}</span>
                </button>

                <a
                  href={buildGoogleCalendarUrl(show)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Add to Google Calendar"
                  className="min-h-[44px] px-3.5 py-2.5 bz-ctrl bg-bz-input hover:bg-bz-btn border border-bz-border text-bz-text-sec hover:text-bz-text text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <span>Google Cal</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                <a
                  href={show.ticketUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Ticket className="w-4 h-4" />
                  <span>Buy Tickets</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

interface CollabPageProps {
  requests: CollabRequest[];
  onSubmitRequest: (req: Omit<CollabRequest, 'id' | 'submittedAt'>) => void;
  showToast: (msg: string) => void;
}

const COLLAB_TYPES = [
  'Guest Feature / Vocals',
  'Split EP / Single',
  'Remix / Tape Rework',
  'Live Bill / Tour Swap',
  'Studio Co-Write',
];

export function CollabPage({ requests, onSubmitRequest, showToast }: CollabPageProps) {
  const [artistName, setArtistName] = useState('');
  const [genre, setGenre] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [collabType, setCollabType] = useState(COLLAB_TYPES[0]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = artistName.trim();
    const cleanGenre = genre.trim();
    const cleanUrl = portfolioUrl.trim();
    const cleanMessage = message.trim();

    if (!cleanName || !cleanGenre || !cleanUrl || !cleanMessage) {
      setError('Please complete all required fields before sending your pitch.');
      return;
    }

    const normalizedUrl = /^https?:\/\//i.test(cleanUrl) ? cleanUrl : `https://${cleanUrl}`;
    try {
      const parsed = new URL(normalizedUrl);
      if (!parsed.hostname.includes('.')) {
        setError('Please enter a valid link to your Bandcamp, Spotify, SoundCloud, or website.');
        return;
      }
    } catch {
      setError('Please enter a valid portfolio URL.');
      return;
    }

    onSubmitRequest({
      artistName: cleanName,
      genre: cleanGenre,
      portfolioUrl: normalizedUrl,
      collabType,
      message: cleanMessage,
    });

    setArtistName('');
    setGenre('');
    setPortfolioUrl('');
    setMessage('');
    setSubmittedNotice(true);
    showToast(`Collaboration request sent from ${cleanName}`);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-28 space-y-8">
      <div className="space-y-1.5 max-w-2xl">
        <p className="text-xs font-mono text-bz-accent">Artists · Producers · Vocalists</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-bz-text">
          Collaborate with {BAND_PROFILE.name}
        </h1>
        <p className="text-sm sm:text-base text-bz-muted">
          Pitch a split release, guest feature, analog tape remix, or regional bill swap. Every
          submission goes straight to the band’s shared inbox.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Collaboration Submission Form */}
        <section className="lg:col-span-7 p-6 sm:p-7 bz-card bg-bz-surface border border-bz-border space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-bz-text">
              Submit a Collaboration Pitch
            </h2>
            <Music2 className="w-5 h-5 text-bz-accent shrink-0" />
          </div>

          {submittedNotice && (
            <div className="p-4 bz-sub bg-bz-surface-alt border border-bz-cash-text/50 text-xs sm:text-sm text-bz-text-sec flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-bz-cash-text">Request received</p>
                <p className="text-bz-text-sec mt-0.5">
                  Your collaboration pitch has been logged for {BAND_PROFILE.name}. You can view it
                  in the recent requests queue.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubmittedNotice(false)}
                className="text-xs text-bz-muted hover:text-bz-text shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3.5 bz-sub bg-bz-danger-bg border border-bz-danger-border text-xs text-bz-danger"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="collab-name" className="text-xs font-medium text-bz-text-sec block">
                  Artist or Band Name
                </label>
                <input
                  id="collab-name"
                  type="text"
                  required
                  value={artistName}
                  onChange={(e) => setArtistName(e.target.value)}
                  placeholder="e.g. Glass Harbor"
                  className="w-full min-h-[44px] px-3.5 bz-ctrl bg-bz-input border border-bz-border text-sm text-bz-text focus:border-bz-accent focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="collab-genre" className="text-xs font-medium text-bz-text-sec block">
                  Genre / Sound
                </label>
                <input
                  id="collab-genre"
                  type="text"
                  required
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  placeholder="e.g. Dream Pop, Synthwave"
                  className="w-full min-h-[44px] px-3.5 bz-ctrl bg-bz-input border border-bz-border text-sm text-bz-text focus:border-bz-accent focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="collab-portfolio"
                className="text-xs font-medium text-bz-text-sec block"
              >
                Music Portfolio Link
              </label>
              <input
                id="collab-portfolio"
                type="url"
                required
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="https://yourband.bandcamp.com or Spotify / SoundCloud link"
                className="w-full min-h-[44px] px-3.5 bz-ctrl bg-bz-input border border-bz-border font-mono text-xs sm:text-sm text-bz-text focus:border-bz-accent focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-bz-text-sec">Collaboration Type</p>
              <div className="flex flex-wrap gap-2">
                {COLLAB_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setCollabType(type)}
                    className={`min-h-[38px] px-3.5 bz-ctrl text-xs font-medium border transition-colors ${
                      collabType === type
                        ? 'bg-bz-inverted-bg text-bz-inverted-fg border-bz-inverted-bg font-semibold'
                        : 'bg-bz-input border-bz-border text-bz-muted hover:text-bz-text'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="collab-message"
                className="text-xs font-medium text-bz-text-sec block"
              >
                Project Idea & Message
              </label>
              <textarea
                id="collab-message"
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us about your track idea, timeline, stems, or city for a shared bill..."
                className="w-full p-3.5 bz-ctrl bg-bz-input border border-bz-border text-sm text-bz-text leading-relaxed focus:border-bz-accent focus:outline-none resize-y"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] px-5 py-3 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Send className="w-4 h-4" />
              <span>Send Collaboration Request</span>
            </button>
          </form>
        </section>

        {/* Right: Incoming & Recent Collaboration Pitches */}
        <aside className="lg:col-span-5 space-y-4">
          <div className="p-6 bz-card bg-bz-surface border border-bz-border space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-bz-text">Recent Collab Pitches</h2>
              <span className="font-mono text-xs text-bz-muted tabular-nums">
                {requests.length} total
              </span>
            </div>

            <div className="divide-y divide-bz-border">
              {requests.map((req) => (
                <div key={req.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-bz-text">{req.artistName}</p>
                      <p className="text-xs text-bz-muted">
                        {req.genre} · {req.collabType}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-bz-muted shrink-0">
                      {req.submittedAt}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-bz-text-sec leading-relaxed">
                    {req.message}
                  </p>
                  <a
                    href={req.portfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-mono text-bz-accent hover:underline break-all"
                  >
                    <span>{req.portfolioUrl.replace(/^https?:\/\//, '')}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
