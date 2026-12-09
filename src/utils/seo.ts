import { BAND_PROFILE } from '../data/bandData';
import type { PageId } from '../types';

interface PageSeoMeta {
  title: string;
  description: string;
}

const PAGE_SEO: Record<PageId, PageSeoMeta> = {
  home: {
    title: 'Bandlinkz — Indie Artist Link Hub, EPK & AI Band Manager',
    description:
      'Build your indie band link hub with 30-second song previews, EPK, tour dates, 0%-cut Cash App merch shop, sovranlyIP.com IP bridge, and Sharron AI manager.',
  },
  about: {
    title: `About ${BAND_PROFILE.name} — Story & Manifesto | Bandlinkz`,
    description: `Read ${BAND_PROFILE.name}'s artist bio, origin story, live stage photography, and sonic manifesto on Bandlinkz.`,
  },
  members: {
    title: `Band Members & Stage Gear Rigs — ${BAND_PROFILE.name} | Bandlinkz`,
    description: `Explore individual musician profiles, roles, personal bios, and live equipment rigs for ${BAND_PROFILE.name}.`,
  },
  'member-detail': {
    title: `Member Profile & Equipment Rig — ${BAND_PROFILE.name} | Bandlinkz`,
    description: `View artist biography, personal quote, and full stage & studio gear setup on Bandlinkz.`,
  },
  discography: {
    title: `Discography & 30-Second Previews — ${BAND_PROFILE.name} | Bandlinkz`,
    description: `Stream 30-second song previews and purchase indie tracks directly with zero platform cut via Cash App.`,
  },
  tour: {
    title: `Tour Dates & Live Tickets — ${BAND_PROFILE.name} | Bandlinkz`,
    description: `See upcoming indie live dates, save shows to your mobile calendar, and grab tickets directly.`,
  },
  collab: {
    title: `Collaborate with ${BAND_PROFILE.name} — Pitch Hub | Bandlinkz`,
    description: `Submit artist collaboration pitches for features, remixes, split releases, or shared live bills.`,
  },
  epk: {
    title: `Electric Press Kit (EPK) — ${BAND_PROFILE.name} | Bandlinkz`,
    description: `Official press bio, pull quotes, stage plot, tech rider, and direct booking contact for promoters and music press.`,
  },
  shop: {
    title: `Merch & Music Mini Shop (0% Cut) — ${BAND_PROFILE.name} | Bandlinkz`,
    description: `Buy indie vinyl, cassettes, tees, and hoodies directly from the band with 0% platform cut via Cash App.`,
  },
  sharron: {
    title: 'Sharron AI — Voice Band Manager & Theme Designer | Bandlinkz',
    description:
      'Permission-gated voice AI band manager that hunts gig leads, drafts EPK pitches, redesigns your page theme, and bridges catalog IP to sovranlyIP.com.',
  },
  money: {
    title: 'Money Center & Smart Revenue Splits | Bandlinkz Pro',
    description:
      'Automate band member percentage splits, collect venue gig guarantees, track expenses, and export CSV tax ledgers.',
  },
  cloud: {
    title: 'Cloud Storage & Merch Design Canvas | Bandlinkz Pro',
    description:
      'Design band logos and print-on-demand t-shirt artwork in the browser, store press assets, and publish straight to your Mini Shop.',
  },
  domains: {
    title: 'Custom Domain & Automatic SSL | Bandlinkz Pro',
    description:
      'Connect your custom .band or .com domain with guided DNS verification and automatic SSL certificates.',
  },
  pro: {
    title: 'Free vs. Pro Plans ($0 & $19/mo) | Bandlinkz',
    description:
      'Compare Bandlinkz Free ($0/mo) and Bandlinkz Pro ($19/mo with 14-day trial) for independent musicians and touring bands.',
  },
  auth: {
    title: 'Secure Member Accounts & Permissions | Bandlinkz',
    description:
      'Verified Google sign-in, role-based band access, payout vault, and all-OFF default permissions for band members.',
  },
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function applyPageSeo(page: PageId, themeBgColor?: string): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const meta = PAGE_SEO[page] ?? PAGE_SEO.home;
  document.title = meta.title;

  const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
  let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', canonicalUrl);

  upsertMeta('name', 'description', meta.description);
  upsertMeta('property', 'og:title', meta.title);
  upsertMeta('property', 'og:description', meta.description);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('name', 'twitter:title', meta.title);
  upsertMeta('name', 'twitter:description', meta.description);

  if (themeBgColor && /^#[0-9a-fA-F]{6}$/.test(themeBgColor)) {
    upsertMeta('name', 'theme-color', themeBgColor);
  }
}
