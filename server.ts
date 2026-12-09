import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type, type FunctionDeclaration } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODEL_NAME = 'gemini-4-hydrogen';
const FALLBACK_MODEL_NAME = 'gemini-3.1-flash-lite';
const TTS_MODEL_NAME = 'gemini-3.8-flash-lite-tts';
const TRANSCRIBE_MODEL_NAME = 'gemini-3.5-transcribe';
const PORT = Number(process.env.PORT) || 3000;
const GEMINI_TIMEOUT_MS = 25000;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 40;

type PlanTier = 'free' | 'pro';
type OpportunityCategory = 'gig' | 'epk' | 'collab' | 'distribution' | 'pod' | 'ip' | 'strategy';
type ActionType =
  | 'draft_gig_booking'
  | 'draft_epk_pitch'
  | 'propose_collab_request'
  | 'propose_ip_protection'
  | 'suggest_expansion_roadmap';
type PermissionKey =
  | 'sharronEnabled'
  | 'sharronBookGigsEnabled'
  | 'sharronSendEpkEnabled'
  | 'sharronOutreachEnabled';
type Priority = 'high' | 'medium' | 'low';

interface NormalizedOpportunity {
  category: OpportunityCategory;
  title: string;
  summary: string;
  actionType: ActionType;
  requiredPermission: PermissionKey;
  priority: Priority;
  targetEntity: string;
  locationOrChannel: string;
  proposedFee: number;
  draftText: string;
}

interface SharronPermissionsPayload {
  sharronEnabled: boolean;
  sharronBookGigsEnabled: boolean;
  sharronSendEpkEnabled: boolean;
  sharronOutreachEnabled: boolean;
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

type UsageBucket = 'textCalls' | 'themeRedesigns' | 'hdVoiceCalls' | 'transcribeCalls';

const MONTHLY_LIMITS: Record<PlanTier, Record<UsageBucket, number>> = {
  free: {
    textCalls: 2,
    themeRedesigns: 3,
    hdVoiceCalls: 0,
    transcribeCalls: 0,
  },
  pro: {
    textCalls: 250,
    themeRedesigns: 30,
    hdVoiceCalls: 60,
    transcribeCalls: 60,
  },
};

const monthlyUsageStore = new Map<string, Record<UsageBucket, number>>();

function getUtcMonthKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

function resolveActorKey(req: Request, body: Record<string, unknown>): string {
  const rawActor = typeof body.actorId === 'string' ? body.actorId.trim() : '';
  if (/^[a-zA-Z0-9_-]{4,128}$/.test(rawActor)) {
    return `uid:${rawActor}`;
  }
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  return `guest:${ip}`;
}

function consumeMonthlyQuota(
  actorKey: string,
  planTier: PlanTier,
  bucket: UsageBucket,
):
  | { allowed: true; monthKey: string; used: number; limit: number; remaining: number }
  | { allowed: false; status: number; code: 'PRO_REQUIRED' | 'QUOTA_EXCEEDED'; error: string; monthKey: string; used: number; limit: number } {
  const monthKey = getUtcMonthKey();
  const limit = MONTHLY_LIMITS[planTier][bucket];
  const storeKey = `${monthKey}:${actorKey}`;
  const existing = monthlyUsageStore.get(storeKey) ?? {
    textCalls: 0,
    themeRedesigns: 0,
    hdVoiceCalls: 0,
    transcribeCalls: 0,
  };

  if (limit <= 0) {
    return {
      allowed: false,
      status: 402,
      code: 'PRO_REQUIRED',
      error:
        bucket === 'hdVoiceCalls'
          ? 'Sharron HD Voice is included in Bandlinkz Pro (60/mo). Free accounts use built-in browser voice at $0.'
          : 'Sharron Voice Microphone input is included in Bandlinkz Pro (60/mo). Type your prompt on Free or upgrade to Pro.',
      monthKey,
      used: existing[bucket],
      limit,
    };
  }

  if (existing[bucket] >= limit) {
    const labelMap: Record<UsageBucket, string> = {
      textCalls: 'Sharron chats & briefings',
      themeRedesigns: 'Sharron theme redesigns',
      hdVoiceCalls: 'Sharron HD voice replies',
      transcribeCalls: 'Sharron voice microphone inputs',
    };
    return {
      allowed: false,
      status: 429,
      code: 'QUOTA_EXCEEDED',
      error:
        planTier === 'free'
          ? `You reached your Free monthly limit (${limit}/${limit} ${labelMap[bucket]}). Upgrade to Bandlinkz Pro ($19/mo) for expanded monthly allowances.`
          : `You reached your Pro monthly fair-use allowance (${limit}/${limit} ${labelMap[bucket]}) for ${monthKey}. Allowance resets on the 1st of next month.`,
      monthKey,
      used: existing[bucket],
      limit,
    };
  }

  existing[bucket] += 1;
  monthlyUsageStore.set(storeKey, existing);
  return {
    allowed: true,
    monthKey,
    used: existing[bucket],
    limit,
    remaining: Math.max(0, limit - existing[bucket]),
  };
}

function refundMonthlyQuota(actorKey: string, bucket: UsageBucket, monthKey: string): void {
  const storeKey = `${monthKey}:${actorKey}`;
  const existing = monthlyUsageStore.get(storeKey);
  if (existing && existing[bucket] > 0) {
    existing[bucket] -= 1;
    monthlyUsageStore.set(storeKey, existing);
  }
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now >= bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (bucket.count >= RATE_LIMIT_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }
  bucket.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

class UpstreamTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UpstreamTimeoutError';
  }
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          reject(new UpstreamTimeoutError('Sharron AI took too long to respond. Please retry.'));
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('temporarily') ||
    msg.includes('overloaded')
  );
}

const MODEL_FALLBACK_CHAIN = [MODEL_NAME, FALLBACK_MODEL_NAME, 'gemini-4-neon'] as const;

async function generateWithFallback<T>(fn: (model: string) => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < MODEL_FALLBACK_CHAIN.length; i += 1) {
    const model = MODEL_FALLBACK_CHAIN[i];
    try {
      return await withTimeout(fn(model), GEMINI_TIMEOUT_MS);
    } catch (err) {
      lastError = err;
      const retryable = isTransientError(err) || err instanceof UpstreamTimeoutError;
      if (!retryable || i === MODEL_FALLBACK_CHAIN.length - 1) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 450));
    }
  }
  throw lastError;
}

function sendSharronError(res: Response, error: unknown, fallbackMessage: string): void {
  if (error instanceof UpstreamTimeoutError) {
    res.status(504).json({ error: error.message, code: 'TIMEOUT' });
    return;
  }
  if (isTransientError(error)) {
    res.status(503).json({
      error: 'Sharron AI is temporarily busy due to high demand. Please tap Retry in a moment.',
      code: 'UPSTREAM_BUSY',
    });
    return;
  }
  const rawMessage = error instanceof Error ? error.message : '';
  if (rawMessage.includes('GEMINI_API_KEY')) {
    res.status(503).json({
      error: 'Sharron AI is not configured on the server yet.',
      code: 'CONFIG_ERROR',
    });
    return;
  }
  const safeMessage =
    rawMessage && !rawMessage.trim().startsWith('{') && rawMessage.length <= 220
      ? rawMessage
      : fallbackMessage;
  res.status(500).json({ error: safeMessage, code: 'SERVER_ERROR' });
}

function safeParseJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        const sliced = JSON.parse(cleaned.slice(start, end + 1));
        return sliced && typeof sliced === 'object' ? (sliced as Record<string, unknown>) : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

let cachedAi: GoogleGenAI | null = null;
let cachedTtsAi: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (cachedAi) return cachedAi;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  cachedAi = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return cachedAi;
}

function getTtsAiClient(): GoogleGenAI {
  if (cachedTtsAi) return cachedTtsAi;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  // speechMetadata and speechConfig require v1beta on @google/genai >= 3.0.0
  cachedTtsAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return cachedTtsAi;
}

interface NormalizedThemeSpec {
  baseLayout: 'studio' | 'editorial' | 'zine';
  themeName: string;
  moodNote: string;
  resetToDefault?: boolean;
  isLight?: boolean;
  bg?: string;
  surface?: string;
  surfaceAlt?: string;
  border?: string;
  text?: string;
  muted?: string;
  accent?: string;
  fontDisplay?: 'grotesque' | 'serif' | 'mono';
  cornerStyle?: 'rounded' | 'soft' | 'sharp';
}

function sanitizeHexColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const clean = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    const [, r, g, b] = clean;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return undefined;
}

function normalizeThemeSpec(raw: Record<string, unknown>): NormalizedThemeSpec {
  const rawLayout = sanitizeString(raw.baseLayout, 20).toLowerCase();
  const baseLayout: 'studio' | 'editorial' | 'zine' =
    rawLayout === 'editorial' || rawLayout === 'zine' ? rawLayout : 'studio';
  const rawFont = sanitizeString(raw.fontDisplay, 20).toLowerCase();
  const fontDisplay: 'grotesque' | 'serif' | 'mono' | undefined =
    rawFont === 'grotesque' || rawFont === 'serif' || rawFont === 'mono' ? rawFont : undefined;
  const rawCorner = sanitizeString(raw.cornerStyle, 20).toLowerCase();
  const cornerStyle: 'rounded' | 'soft' | 'sharp' | undefined =
    rawCorner === 'rounded' || rawCorner === 'soft' || rawCorner === 'sharp'
      ? rawCorner
      : undefined;

  return {
    baseLayout,
    themeName: sanitizeString(raw.themeName, 60, `Sharron ${baseLayout[0].toUpperCase()}${baseLayout.slice(1)}`),
    moodNote: sanitizeString(raw.moodNote, 180, 'Custom minimalist theme crafted by Sharron.'),
    resetToDefault: Boolean(raw.resetToDefault),
    isLight: typeof raw.isLight === 'boolean' ? raw.isLight : undefined,
    bg: sanitizeHexColor(raw.bg),
    surface: sanitizeHexColor(raw.surface),
    surfaceAlt: sanitizeHexColor(raw.surfaceAlt),
    border: sanitizeHexColor(raw.border),
    text: sanitizeHexColor(raw.text),
    muted: sanitizeHexColor(raw.muted),
    accent: sanitizeHexColor(raw.accent),
    fontDisplay,
    cornerStyle,
  };
}

function sanitizeString(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

function sanitizeStringArray(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, maxLen))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

function sanitizePlanTier(value: unknown): PlanTier {
  return value === 'pro' ? 'pro' : 'free';
}

function sanitizePermissions(raw: unknown): SharronPermissionsPayload {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    sharronEnabled: Boolean(obj.sharronEnabled),
    sharronBookGigsEnabled: Boolean(obj.sharronBookGigsEnabled),
    sharronSendEpkEnabled: Boolean(obj.sharronSendEpkEnabled),
    sharronOutreachEnabled: Boolean(obj.sharronOutreachEnabled),
  };
}

function permissionForAction(actionType: ActionType): PermissionKey {
  switch (actionType) {
    case 'draft_gig_booking':
      return 'sharronBookGigsEnabled';
    case 'draft_epk_pitch':
      return 'sharronSendEpkEnabled';
    case 'propose_collab_request':
    case 'propose_ip_protection':
    case 'suggest_expansion_roadmap':
      return 'sharronOutreachEnabled';
  }
}

const ALLOWED_CATEGORIES: OpportunityCategory[] = [
  'gig',
  'epk',
  'collab',
  'distribution',
  'pod',
  'ip',
  'strategy',
];

const ALLOWED_ACTIONS: ActionType[] = [
  'draft_gig_booking',
  'draft_epk_pitch',
  'propose_collab_request',
  'propose_ip_protection',
  'suggest_expansion_roadmap',
];

const ALLOWED_PRIORITIES: Priority[] = ['high', 'medium', 'low'];

function normalizeOpportunity(raw: Record<string, unknown>): NormalizedOpportunity | null {
  const title = sanitizeString(raw.title, 120);
  const summary = sanitizeString(raw.summary, 400);
  if (title.length < 3 || summary.length < 10) return null;

  const rawCategory = sanitizeString(raw.category, 30) as OpportunityCategory;
  const category: OpportunityCategory = ALLOWED_CATEGORIES.includes(rawCategory)
    ? rawCategory
    : 'strategy';

  const rawAction = sanitizeString(raw.actionType, 40) as ActionType;
  const actionType: ActionType = ALLOWED_ACTIONS.includes(rawAction)
    ? rawAction
    : 'suggest_expansion_roadmap';

  const rawPriority = sanitizeString(raw.priority, 16) as Priority;
  const priority: Priority = ALLOWED_PRIORITIES.includes(rawPriority) ? rawPriority : 'medium';

  const feeNum = Number(raw.proposedFee);
  const proposedFee =
    Number.isFinite(feeNum) && feeNum >= 0 && feeNum <= 1000000 ? Math.round(feeNum) : 0;

  return {
    category,
    title,
    summary,
    actionType,
    requiredPermission: permissionForAction(actionType),
    priority,
    targetEntity: sanitizeString(raw.targetEntity, 120, 'Bandlinkz Expansion'),
    locationOrChannel: sanitizeString(raw.locationOrChannel, 120, 'Direct Outreach'),
    proposedFee,
    draftText: sanitizeString(raw.draftText, 800, summary),
  };
}

const SHARRON_TOOLS: FunctionDeclaration[] = [
  {
    name: 'draft_gig_booking',
    description:
      'Prepare a gig booking proposal and pending venue guarantee invoice for the band to review and approve.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        venue: { type: Type.STRING, description: 'Target indie venue or festival name.' },
        city: { type: Type.STRING, description: 'City and state/country.' },
        proposedFee: {
          type: Type.NUMBER,
          description: 'Proposed artist guarantee in USD (0 if door-split only).',
        },
        targetWindow: { type: Type.STRING, description: 'Target date or weekend window.' },
        pitchNote: {
          type: Type.STRING,
          description: 'Concise booking inquiry message ready to send to the talent buyer.',
        },
      },
      required: ['venue', 'city', 'proposedFee', 'pitchNote'],
    },
  },
  {
    name: 'draft_epk_pitch',
    description:
      'Prepare a tailored Electronic Press Kit (EPK) pitch for an indie music blog, college radio station, or playlist curator.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        outletName: { type: Type.STRING, description: 'Press outlet, radio station, or curator name.' },
        channel: { type: Type.STRING, description: 'Outreach channel such as Press Email, Radio Sub, or Blog.' },
        angle: { type: Type.STRING, description: 'Headline angle for the EPK pitch.' },
        pitchBody: {
          type: Type.STRING,
          description: 'Ready-to-send EPK pitch email referencing the band sound and Bandlinkz EPK.',
        },
      },
      required: ['outletName', 'channel', 'angle', 'pitchBody'],
    },
  },
  {
    name: 'propose_collab_request',
    description:
      'Draft an artist collaboration, remix, print-on-demand merch partner, or digital distribution outreach request.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        targetPartner: { type: Type.STRING, description: 'Artist, producer, POD partner, or distributor name.' },
        category: {
          type: Type.STRING,
          description: 'One of: collab, pod, distribution.',
        },
        collabType: {
          type: Type.STRING,
          description: 'Type of request (e.g., Split Single, Printful POD Drop, Pre-Save Campaign).',
        },
        pitchMessage: {
          type: Type.STRING,
          description: 'Concrete outreach or setup request message.',
        },
      },
      required: ['targetPartner', 'category', 'collabType', 'pitchMessage'],
    },
  },
  {
    name: 'propose_ip_protection',
    description:
      'Propose registering song masters, band split sheets, or merch artwork IP on sovranlyIP.com (Creative Sovereignty LLC).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        assetTitle: { type: Type.STRING, description: 'Track, album, split sheet, or merch design title.' },
        assetType: {
          type: Type.STRING,
          description: 'Type of IP asset (e.g., Master Recording, Split Sheet, Merch Artwork).',
        },
        reason: {
          type: Type.STRING,
          description: 'Why the band should register or timestamp this IP before release or merch drop.',
        },
        checklistNote: {
          type: Type.STRING,
          description: 'Short checklist of what to prepare before opening sovranlyIP.com.',
        },
      },
      required: ['assetTitle', 'assetType', 'reason', 'checklistNote'],
    },
  },
  {
    name: 'suggest_expansion_roadmap',
    description:
      'Provide a structured, realistic indie band expansion plan covering touring, merch POD, distribution, or fan direct sales.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Short roadmap title.' },
        focusArea: {
          type: Type.STRING,
          description: 'Primary growth area (Touring, Merch POD, Digital Distribution, Sync, Direct-to-Fan).',
        },
        summary: { type: Type.STRING, description: 'Clear overview of the growth opportunity.' },
        actionPlan: {
          type: Type.STRING,
          description: 'Step-by-step practical checklist the band can execute this week.',
        },
      },
      required: ['title', 'focusArea', 'summary', 'actionPlan'],
    },
  },
  {
    name: 'redesign_page_theme',
    description:
      'Directly redesign the Bandlinkz visual theme, layout structure, color palette, typography, and corner geometry right inside the live app.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        baseLayout: {
          type: Type.STRING,
          description: 'Layout architecture: "studio" (asymmetric grid), "editorial" (centered monograph), or "zine" (brutalist poster).',
        },
        themeName: {
          type: Type.STRING,
          description: 'Short evocative name for this redesign (e.g., "Midnight Velvet", "Warm Gallery").',
        },
        moodNote: {
          type: Type.STRING,
          description: 'One concise sentence explaining the design mood applied.',
        },
        resetToDefault: {
          type: Type.BOOLEAN,
          description: 'Set true if the user wants to reset custom colors back to the clean default theme.',
        },
        isLight: {
          type: Type.BOOLEAN,
          description: 'True for light paper/gallery backgrounds, false for dark studio/stage themes.',
        },
        bg: { type: Type.STRING, description: 'Page background hex color like #0A0A0F or #F6F4EE.' },
        surface: { type: Type.STRING, description: 'Primary card surface hex color.' },
        surfaceAlt: { type: Type.STRING, description: 'Secondary panel surface hex color.' },
        border: { type: Type.STRING, description: 'Subtle divider/border hex color.' },
        text: { type: Type.STRING, description: 'High-contrast primary text hex color.' },
        muted: { type: Type.STRING, description: 'Secondary muted label hex color.' },
        accent: { type: Type.STRING, description: 'Bold brand accent hex color.' },
        fontDisplay: {
          type: Type.STRING,
          description: 'Headline typography family: "grotesque", "serif", or "mono".',
        },
        cornerStyle: {
          type: Type.STRING,
          description: 'Card/button corners: "rounded", "soft", or "sharp".',
        },
      },
      required: ['baseLayout', 'themeName', 'moodNote'],
    },
  },
];

const PLAN_CATALOG = {
  free: {
    id: 'free',
    name: 'Bandlinkz Free',
    priceMonthlyUsd: 0,
    monthlyQuotas: MONTHLY_LIMITS.free,
    highlights: [
      'Artist Link Hub & all 3 Page Themes (Studio, Editorial, Zine)',
      'About / Bio, Band Members & Individual Equipment Rig Pages',
      'Electric Press Kit (EPK), Tour Dates & Collab Intake Hub',
      'Discography with 30-Second Previews & Mini Shop (0% Cash App cut)',
      'Secure Member Accounts (Google Sign-In, all-OFF defaults)',
      'Direct sovranlyIP.com IP handoff links',
      'Sharron Free Fair-Use: 2 briefings/mo, 3 theme redesigns/mo & built-in browser voice',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Bandlinkz Pro',
    priceMonthlyUsd: 19,
    trialDays: 14,
    monthlyQuotas: MONTHLY_LIMITS.pro,
    highlights: [
      'Everything in Bandlinkz Free',
      'Sharron AI Pro Suite: 250 chats & briefings/mo, 60 HD voice replies/mo, 60 mic inputs/mo, 30 theme redesigns/mo',
      'Money Center, Smart Contract Revenue Splits, Gig Invoicing & CSV Tax Ledger',
      '50 GB Cloud Storage, Browser Merch & Logo Design Canvas, POD Export',
      'Custom Domain (.band / .com) with DNS Verification & Automatic SSL',
    ],
  },
};

async function createServer() {
  const app = express();

  // Dedicated 5MB JSON limit ONLY for voice transcription audio payloads
  app.post(
    '/api/sharron/transcribe',
    express.json({ limit: '5mb' }),
    (err: unknown, _req: Request, res: Response, next: NextFunction) => {
      if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
        res.status(400).json({ error: 'Invalid audio payload format.', code: 'BAD_JSON' });
        return;
      }
      next(err);
    },
    async (req: Request, res: Response) => {
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const check = checkRateLimit(ip);
      if (!check.allowed) {
        res.status(429).json({
          error: `Too many requests to Sharron. Please wait ${check.retryAfterSec} seconds and retry.`,
          code: 'RATE_LIMITED',
        });
        return;
      }
      let consumedQuota: { actorKey: string; monthKey: string } | null = null;
      try {
        const body =
          req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
        const planTier = sanitizePlanTier(body.planTier);
        const actorKey = resolveActorKey(req, body);

        if (MONTHLY_LIMITS[planTier].transcribeCalls <= 0) {
          const blocked = consumeMonthlyQuota(actorKey, planTier, 'transcribeCalls');
          if (!blocked.allowed) {
            res.status(blocked.status).json({ error: blocked.error, code: blocked.code, quota: blocked });
            return;
          }
        }

        const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
        const rawMime = sanitizeString(body.mimeType, 40, 'audio/webm');
        const allowedMimes = ['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg'];
        const baseMime = rawMime.split(';')[0].trim().toLowerCase();
        const mimeType = allowedMimes.includes(baseMime) ? baseMime : 'audio/webm';

        if (!audioBase64 || audioBase64.length < 40) {
          res.status(400).json({ error: 'No voice recording received. Please try speaking again.', code: 'VALIDATION_ERROR' });
          return;
        }
        if (audioBase64.length > 4_800_000) {
          res.status(413).json({ error: 'Voice clip is too long. Keep requests under 20 seconds.', code: 'PAYLOAD_TOO_LARGE' });
          return;
        }

        const quota = consumeMonthlyQuota(actorKey, planTier, 'transcribeCalls');
        if (!quota.allowed) {
          res.status(quota.status).json({ error: quota.error, code: quota.code, quota });
          return;
        }
        consumedQuota = { actorKey, monthKey: quota.monthKey };

        const ai = getAiClient();
        const response = await withTimeout(
          ai.models.generateContent({
            model: TRANSCRIBE_MODEL_NAME,
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: audioBase64,
                  },
                },
                {
                  text: 'Transcribe the spoken words accurately for an indie music manager assistant named Sharron. Return only the clean transcript text without quotes or commentary.',
                },
              ],
            },
          }),
          GEMINI_TIMEOUT_MS,
        );

        const transcript = sanitizeString(response.text, 800);
        if (!transcript) {
          refundMonthlyQuota(consumedQuota.actorKey, 'transcribeCalls', consumedQuota.monthKey);
          res.status(422).json({
            error: 'Could not catch clear speech. Try speaking closer to the mic or type your request.',
            code: 'EMPTY_TRANSCRIPT',
          });
          return;
        }

        res.json({ transcript });
      } catch (error) {
        if (consumedQuota) {
          refundMonthlyQuota(consumedQuota.actorKey, 'transcribeCalls', consumedQuota.monthKey);
        }
        console.error('Sharron transcribe error:', error);
        sendSharronError(res, error, 'Unable to transcribe audio right now. Please type your request.');
      }
    },
  );

  app.use(express.json({ limit: '64kb' }));

  // Malformed JSON error middleware (returns clean JSON instead of HTML)
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON request payload.', code: 'BAD_JSON' });
      return;
    }
    next(err);
  });

  // Health & Plan Catalog endpoints
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      manager: 'Sharron',
      voiceEnabled: Boolean(process.env.GEMINI_API_KEY),
      themeDesignerEnabled: Boolean(process.env.GEMINI_API_KEY),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.get('/api/plans', (_req: Request, res: Response) => {
    res.json({ plans: PLAN_CATALOG });
  });

  // Rate-limit middleware for Sharron AI routes
  app.use('/api/sharron', (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const check = checkRateLimit(ip);
    if (!check.allowed) {
      res.status(429).json({
        error: `Too many requests to Sharron. Please wait ${check.retryAfterSec} seconds and retry.`,
        code: 'RATE_LIMITED',
        retryAfterSec: check.retryAfterSec,
      });
      return;
    }
    next();
  });

  // 1. Sharron Sign-In & On-Demand Opportunity Briefing (Free: 2 preview leads, Pro: 4 full leads)
  app.post('/api/sharron/briefing', async (req: Request, res: Response) => {
    let consumedQuota: { actorKey: string; monthKey: string } | null = null;
    try {
      const body =
        req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const planTier = sanitizePlanTier(body.planTier);
      const actorKey = resolveActorKey(req, body);
      const quota = consumeMonthlyQuota(actorKey, planTier, 'textCalls');
      if (!quota.allowed) {
        res.status(quota.status).json({ error: quota.error, code: quota.code, quota });
        return;
      }
      consumedQuota = { actorKey, monthKey: quota.monthKey };

      const bandName = sanitizeString(body.bandName, 80, 'Velvet Static');
      const location = sanitizeString(body.location, 80, 'Portland, OR');
      const genre = sanitizeString(body.genre, 100, 'Indie Shoegaze / Post-Punk');
      const memberName = sanitizeString(body.memberName, 80, 'Band Member');
      const memberRole = sanitizeString(body.memberRole, 40, 'Band Member');
      const permissions = sanitizePermissions(body.permissions);
      const tracks = sanitizeStringArray(body.tracks, 8, 80);
      const upcomingCities = sanitizeStringArray(body.upcomingCities, 8, 60);

      const targetCount = planTier === 'pro' ? 4 : 2;
      const ai = getAiClient();

      const prompt = [
        `Prepare a concise opportunity briefing for ${memberName} (${memberRole}) of ${bandName}.`,
        `Plan tier: ${planTier.toUpperCase()}. Band context: Genre = ${genre}; Home base = ${location}.`,
        tracks.length ? `Catalog tracks: ${tracks.join(', ')}.` : '',
        upcomingCities.length ? `Current tour stops: ${upcomingCities.join(', ')}.` : '',
        `Current member permissions: bookGigs=${permissions.sharronBookGigsEnabled}, sendEpk=${permissions.sharronSendEpkEnabled}, outreach=${permissions.sharronOutreachEnabled}.`,
        planTier === 'pro'
          ? [
              `Deliver exactly 4 distinct, practical expansion opportunities:`,
              `1) category="gig", actionType="draft_gig_booking": a realistic regional indie venue or college gig lead with a ready-to-send booking pitch and realistic guarantee (in USD).`,
              `2) category="epk", actionType="draft_epk_pitch": a targeted college radio, zine, or indie press EPK pitch referencing one of the band's tracks.`,
              `3) category="pod" or "distribution" or "collab", actionType="propose_collab_request" or "suggest_expansion_roadmap": a concrete merch print-on-demand drop, digital distribution pre-save tie-in, or regional artist collab idea.`,
              `4) category="ip", actionType="propose_ip_protection": a practical reminder to register a track master, band split sheet, or merch artwork on sovranlyIP.com (Creative Sovereignty LLC) before wide release.`,
            ].join('\n')
          : [
              `Deliver exactly 2 concise preview opportunities:`,
              `1) category="gig", actionType="draft_gig_booking": one realistic regional indie venue lead.`,
              `2) category="ip", actionType="propose_ip_protection": one practical reminder to register catalog masters or merch art on sovranlyIP.com (Creative Sovereignty LLC).`,
            ].join('\n'),
        `CRITICAL RULES: Never invent fake streaming numbers, fake follower counts, or guaranteed revenue claims. Keep every draft practical, grounded, and respectful of user approval.`,
      ]
        .filter(Boolean)
        .join('\n');

      const response = await generateWithFallback((model) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction:
              'You are Sharron, the AI Digital Band Manager inside Bandlinkz. You help independent musicians book gigs, pitch EPKs, organize merch/distribution expansion, and protect their IP via sovranlyIP.com. Never fabricate analytics, listener counts, or misleading promises. Always frame actions as proposals requiring explicit member permission.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                greeting: {
                  type: Type.STRING,
                  description: 'Warm, crisp 1-2 sentence briefing greeting from Sharron.',
                },
                opportunities: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      category: {
                        type: Type.STRING,
                        enum: ['gig', 'epk', 'collab', 'distribution', 'pod', 'ip', 'strategy'],
                      },
                      title: { type: Type.STRING },
                      summary: { type: Type.STRING },
                      actionType: {
                        type: Type.STRING,
                        enum: [
                          'draft_gig_booking',
                          'draft_epk_pitch',
                          'propose_collab_request',
                          'propose_ip_protection',
                          'suggest_expansion_roadmap',
                        ],
                      },
                      priority: {
                        type: Type.STRING,
                        enum: ['high', 'medium', 'low'],
                      },
                      targetEntity: { type: Type.STRING },
                      locationOrChannel: { type: Type.STRING },
                      proposedFee: { type: Type.NUMBER },
                      draftText: { type: Type.STRING },
                    },
                    required: [
                      'category',
                      'title',
                      'summary',
                      'actionType',
                      'priority',
                      'targetEntity',
                      'locationOrChannel',
                      'proposedFee',
                      'draftText',
                    ],
                  },
                },
              },
              required: ['greeting', 'opportunities'],
            },
          },
        }),
      );

      const rawText = response.text;
      if (!rawText) {
        refundMonthlyQuota(consumedQuota.actorKey, 'textCalls', consumedQuota.monthKey);
        res.status(502).json({
          error: 'Sharron returned an empty briefing response. Please retry.',
          code: 'EMPTY_UPSTREAM',
        });
        return;
      }

      const parsed = safeParseJsonObject(rawText);
      if (!parsed) {
        refundMonthlyQuota(consumedQuota.actorKey, 'textCalls', consumedQuota.monthKey);
        res.status(502).json({
          error: 'Sharron returned an unreadable response format. Please retry.',
          code: 'INVALID_UPSTREAM_JSON',
        });
        return;
      }

      const rawList = Array.isArray(parsed.opportunities) ? parsed.opportunities : [];
      const opportunities: NormalizedOpportunity[] = rawList
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map(normalizeOpportunity)
        .filter((item): item is NormalizedOpportunity => item !== null)
        .slice(0, targetCount);

      if (opportunities.length === 0) {
        refundMonthlyQuota(consumedQuota.actorKey, 'textCalls', consumedQuota.monthKey);
        res.status(502).json({
          error: 'Sharron could not format actionable opportunities. Please retry.',
          code: 'EMPTY_OPPORTUNITIES',
        });
        return;
      }

      res.json({
        planTier,
        greeting: sanitizeString(
          parsed.greeting,
          240,
          `Welcome back, ${memberName}. I scanned fresh leads for ${bandName}.`,
        ),
        opportunities,
      });
    } catch (error) {
      if (consumedQuota) {
        refundMonthlyQuota(consumedQuota.actorKey, 'textCalls', consumedQuota.monthKey);
      }
      console.error('Sharron briefing error:', error);
      sendSharronError(res, error, 'Unable to reach Sharron AI briefing service right now.');
    }
  });

  // 2. Sharron Agentic Chat & Permission-Gated Action Planner (Pro Tier)
  app.post('/api/sharron/agent', async (req: Request, res: Response) => {
    let consumedQuota: { actorKey: string; monthKey: string } | null = null;
    try {
      const body =
        req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const planTier = sanitizePlanTier(body.planTier);
      if (planTier !== 'pro') {
        res.status(402).json({
          error:
            'Sharron Agentic Console & 1-tap action drafting are part of Bandlinkz Pro ($19/mo or 14-day free trial).',
          code: 'PRO_REQUIRED',
        });
        return;
      }

      const message = sanitizeString(body.message, 1000);
      if (!message) {
        res.status(400).json({
          error: 'Please enter a request or question for Sharron.',
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const actorKey = resolveActorKey(req, body);
      const quota = consumeMonthlyQuota(actorKey, planTier, 'textCalls');
      if (!quota.allowed) {
        res.status(quota.status).json({ error: quota.error, code: quota.code, quota });
        return;
      }
      consumedQuota = { actorKey, monthKey: quota.monthKey };

      const bandName = sanitizeString(body.bandName, 80, 'Velvet Static');
      const location = sanitizeString(body.location, 80, 'Portland, OR');
      const genre = sanitizeString(body.genre, 100, 'Indie Shoegaze / Post-Punk');
      const memberName = sanitizeString(body.memberName, 80, 'Band Member');
      const memberRole = sanitizeString(body.memberRole, 40, 'Band Member');
      const tracks = sanitizeStringArray(body.tracks, 8, 80);
      const permissions = sanitizePermissions(body.permissions);

      const rawHistory = Array.isArray(body.history) ? body.history.slice(-8) : [];
      const historyLines = rawHistory
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) => {
          const speaker = item.role === 'assistant' ? 'Sharron' : memberName;
          const text = sanitizeString(item.text, 400);
          return text ? `${speaker}: ${text}` : '';
        })
        .filter(Boolean);

      const ai = getAiClient();

      const prompt = [
        `Band: ${bandName} (${genre}, based in ${location}).`,
        tracks.length ? `Tracks: ${tracks.join(', ')}.` : '',
        `Member speaking: ${memberName} (${memberRole}).`,
        `Active member permissions right now:`,
        `- Book Gigs & Draft Venue Invoices (sharronBookGigsEnabled): ${permissions.sharronBookGigsEnabled ? 'ON' : 'OFF'}`,
        `- Prepare & Dispatch EPK Pitches (sharronSendEpkEnabled): ${permissions.sharronSendEpkEnabled ? 'ON' : 'OFF'}`,
        `- Collabs, POD, Distribution & SovranlyIP Requests (sharronOutreachEnabled): ${permissions.sharronOutreachEnabled ? 'ON' : 'OFF'}`,
        historyLines.length ? `Recent conversation:\n${historyLines.join('\n')}` : '',
        `New request from ${memberName}: ${message}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await generateWithFallback((model) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction:
              'You are Sharron, a voice-capable agentic AI Digital Band Manager and minimalist creative director inside Bandlinkz (Creative Sovereignty LLC). Guide independent musicians to expand sustainably through gig bookings, EPK press pitches, artist collaborations, print-on-demand merch, digital distribution partnerships, protecting songs/splits/merch art on sovranlyIP.com, AND directly redesigning the Bandlinkz page theme/layout/colors on request. Whenever the musician asks you to change or redesign the page look, colors, mood, font, or layout (studio, editorial, or zine), call redesign_page_theme immediately so the live page updates right away. Whenever they ask to book a gig, pitch an EPK, request a collab/POD/distribution partnership, protect IP, or build an expansion roadmap, call the corresponding tool to prepare a concrete proposal card alongside a clear, grounded text reply. Never invent fake streaming numbers, fake analytics, or guaranteed income. Always note if the member needs to turn ON the corresponding permission switch before executing business actions.',
            tools: [{ functionDeclarations: SHARRON_TOOLS }],
          },
        }),
      );

      const proposedActions: NormalizedOpportunity[] = [];
      let themeUpdate: NormalizedThemeSpec | null = null;
      const calls = response.functionCalls ?? [];

      for (const call of calls) {
        const args = (call.args ?? {}) as Record<string, unknown>;
        if (call.name === 'draft_gig_booking') {
          const venue = sanitizeString(args.venue, 120, 'Regional Indie Venue');
          const city = sanitizeString(args.city, 120, location);
          const fee = Number(args.proposedFee);
          const targetWindow = sanitizeString(args.targetWindow, 60, 'Upcoming Window');
          const pitchNote = sanitizeString(args.pitchNote, 800);
          const opp = normalizeOpportunity({
            category: 'gig',
            title: `Book ${venue} (${city})`,
            summary: `Target window: ${targetWindow}. Approve to queue a pending gig booking invoice in Money Center and copy the venue inquiry.`,
            actionType: 'draft_gig_booking',
            priority: 'high',
            targetEntity: venue,
            locationOrChannel: city,
            proposedFee: Number.isFinite(fee) ? fee : 0,
            draftText: pitchNote || `Booking inquiry for ${bandName} at ${venue} (${city}).`,
          });
          if (opp) proposedActions.push(opp);
        } else if (call.name === 'draft_epk_pitch') {
          const outlet = sanitizeString(args.outletName, 120, 'Indie Music Press');
          const channel = sanitizeString(args.channel, 120, 'EPK Email Pitch');
          const angle = sanitizeString(args.angle, 120, `EPK Pitch: ${bandName}`);
          const pitchBody = sanitizeString(args.pitchBody, 800);
          const opp = normalizeOpportunity({
            category: 'epk',
            title: `EPK Pitch to ${outlet}`,
            summary: angle.length >= 10 ? angle : `Tailored EPK pitch angle prepared for ${outlet}.`,
            actionType: 'draft_epk_pitch',
            priority: 'medium',
            targetEntity: outlet,
            locationOrChannel: channel,
            proposedFee: 0,
            draftText: pitchBody || `Press kit introduction for ${bandName}.`,
          });
          if (opp) proposedActions.push(opp);
        } else if (call.name === 'propose_collab_request') {
          const partner = sanitizeString(args.targetPartner, 120, 'Indie Partner');
          const rawCat = sanitizeString(args.category, 20);
          const category: OpportunityCategory =
            rawCat === 'pod' || rawCat === 'distribution' ? rawCat : 'collab';
          const collabType = sanitizeString(args.collabType, 120, 'Collaboration');
          const pitchMessage = sanitizeString(args.pitchMessage, 800);
          const opp = normalizeOpportunity({
            category,
            title: `${collabType}: ${partner}`,
            summary: `Prepared outreach request for ${partner} (${collabType}). Approve to log in Collab Hub and copy pitch.`,
            actionType: 'propose_collab_request',
            priority: 'medium',
            targetEntity: partner,
            locationOrChannel: collabType,
            proposedFee: 0,
            draftText: pitchMessage || `Outreach proposal from ${bandName} regarding ${collabType}.`,
          });
          if (opp) proposedActions.push(opp);
        } else if (call.name === 'propose_ip_protection') {
          const assetTitle = sanitizeString(args.assetTitle, 120, `${bandName} Release`);
          const assetType = sanitizeString(args.assetType, 80, 'Master & Split Proof');
          const reason = sanitizeString(args.reason, 400);
          const checklistNote = sanitizeString(args.checklistNote, 800);
          const opp = normalizeOpportunity({
            category: 'ip',
            title: `Protect ${assetTitle} on sovranlyIP.com`,
            summary:
              reason.length >= 10
                ? reason
                : `Register ${assetType} ownership proof on sovranlyIP.com before wide distribution.`,
            actionType: 'propose_ip_protection',
            priority: 'high',
            targetEntity: assetTitle,
            locationOrChannel: `sovranlyIP.com · ${assetType}`,
            proposedFee: 0,
            draftText:
              checklistNote ||
              `Prepare master audio, writer split percentages, and artwork files before registering on sovranlyIP.com.`,
          });
          if (opp) proposedActions.push(opp);
        } else if (call.name === 'suggest_expansion_roadmap') {
          const title = sanitizeString(args.title, 120, 'Band Expansion Roadmap');
          const focusArea = sanitizeString(args.focusArea, 120, 'Growth Strategy');
          const summary = sanitizeString(args.summary, 400);
          const actionPlan = sanitizeString(args.actionPlan, 800);
          const opp = normalizeOpportunity({
            category: 'strategy',
            title,
            summary:
              summary.length >= 10
                ? summary
                : `Actionable expansion roadmap focused on ${focusArea}.`,
            actionType: 'suggest_expansion_roadmap',
            priority: 'medium',
            targetEntity: focusArea,
            locationOrChannel: 'Bandlinkz Strategy',
            proposedFee: 0,
            draftText: actionPlan || summary,
          });
          if (opp) proposedActions.push(opp);
        } else if (call.name === 'redesign_page_theme') {
          themeUpdate = normalizeThemeSpec(args);
        }
      }

      let reply = sanitizeString(response.text, 2400);
      if (!reply && themeUpdate) {
        reply = `Done — I redesigned your page with "${themeUpdate.themeName}" (${themeUpdate.baseLayout} layout). ${themeUpdate.moodNote}`;
      } else if (!reply && proposedActions.length > 0) {
        const titles = proposedActions.map((a) => `"${a.title}"`).join(', ');
        reply = `I prepared ${proposedActions.length === 1 ? 'a proposal' : `${proposedActions.length} proposals`} for your review: ${titles}. Review the draft below and click Approve & Execute when your matching permission switch is ON.`;
      }

      if (!reply && proposedActions.length === 0 && !themeUpdate) {
        refundMonthlyQuota(consumedQuota.actorKey, 'textCalls', consumedQuota.monthKey);
        res.status(502).json({
          error: 'Sharron did not return a response. Please retry.',
          code: 'EMPTY_UPSTREAM',
        });
        return;
      }

      res.json({ reply, proposedActions, themeUpdate });
    } catch (error) {
      if (consumedQuota) {
        refundMonthlyQuota(consumedQuota.actorKey, 'textCalls', consumedQuota.monthKey);
      }
      console.error('Sharron agent error:', error);
      sendSharronError(res, error, 'Unable to reach Sharron AI manager right now.');
    }
  });

  // 3. Sharron HD Voice Output (Gemini 3.8 Flash Lite TTS — Pro Tier, 60/mo cap; Free uses $0 browser voice)
  app.post('/api/sharron/speak', async (req: Request, res: Response) => {
    let consumedQuota: { actorKey: string; monthKey: string } | null = null;
    try {
      const body =
        req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const planTier = sanitizePlanTier(body.planTier);
      const actorKey = resolveActorKey(req, body);
      if (MONTHLY_LIMITS[planTier].hdVoiceCalls <= 0) {
        const blocked = consumeMonthlyQuota(actorKey, planTier, 'hdVoiceCalls');
        if (!blocked.allowed) {
          res.status(blocked.status).json({ error: blocked.error, code: blocked.code, quota: blocked });
          return;
        }
      }

      const text = sanitizeString(body.text, 600);
      if (!text) {
        res.status(400).json({ error: 'No text provided for Sharron to speak.', code: 'VALIDATION_ERROR' });
        return;
      }

      const quota = consumeMonthlyQuota(actorKey, planTier, 'hdVoiceCalls');
      if (!quota.allowed) {
        res.status(quota.status).json({ error: quota.error, code: quota.code, quota });
        return;
      }
      consumedQuota = { actorKey, monthKey: quota.monthKey };

      const ttsAi = getTtsAiClient();
      const response = await withTimeout(
        ttsAi.models.generateContent({
          model: TTS_MODEL_NAME,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text,
                  speechMetadata: {
                    style: 'Warm, confident, minimalist indie band manager — crisp, conversational, concise',
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
          },
        }),
        GEMINI_TIMEOUT_MS,
      );

      const audioBase64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!audioBase64) {
        refundMonthlyQuota(consumedQuota.actorKey, 'hdVoiceCalls', consumedQuota.monthKey);
        res.status(502).json({
          error: 'Sharron voice synthesis returned empty audio. Please retry.',
          code: 'EMPTY_AUDIO',
        });
        return;
      }

      res.json({ audioBase64, mimeType: 'audio/wav' });
    } catch (error) {
      if (consumedQuota) {
        refundMonthlyQuota(consumedQuota.actorKey, 'hdVoiceCalls', consumedQuota.monthKey);
      }
      console.error('Sharron TTS error:', error);
      sendSharronError(res, error, 'Sharron voice playback is temporarily unavailable.');
    }
  });

  // 4. Sharron Direct Theme Redesign (Available Free & Pro so anyone can style via Sharron)
  app.post('/api/sharron/redesign-theme', async (req: Request, res: Response) => {
    let consumedQuota: { actorKey: string; monthKey: string } | null = null;
    try {
      const body =
        req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const planTier = sanitizePlanTier(body.planTier);
      const instruction = sanitizeString(body.instruction, 400);
      const currentLayout = sanitizeString(body.currentLayout, 20, 'studio');
      if (!instruction) {
        res.status(400).json({
          error: 'Tell Sharron the vibe, colors, or layout you want (for example: "warm minimal editorial" or "neon synth dark studio").',
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const actorKey = resolveActorKey(req, body);
      const quota = consumeMonthlyQuota(actorKey, planTier, 'themeRedesigns');
      if (!quota.allowed) {
        res.status(quota.status).json({ error: quota.error, code: quota.code, quota });
        return;
      }
      consumedQuota = { actorKey, monthKey: quota.monthKey };

      const ai = getAiClient();
      const prompt = [
        `The creator wants Sharron to directly redesign their Bandlinkz page theme.`,
        `Current layout: ${currentLayout}.`,
        `Creator's request: "${instruction}"`,
        `Choose the best baseLayout ("studio" = asymmetric dark/moody showcase, "editorial" = centered clean monograph, "zine" = sharp high-contrast poster).`,
        `Craft a cohesive, minimalist, high-contrast color palette (WCAG AA compliant between bg/surface and text, and vibrant tasteful accent).`,
        `If the creator asks to "reset", "restore default", or "go back to default", set resetToDefault=true and pick the requested baseLayout.`,
      ].join('\n');

      const response = await generateWithFallback((model) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction:
              'You are Sharron, the minimalist creative director and AI Digital Band Manager inside Bandlinkz (Creative Sovereignty LLC). Design clean, intuitive, high-contrast palettes and layouts with restraint and sophistication. Always return valid JSON matching the schema.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: {
                  type: Type.STRING,
                  description: 'Short, friendly 1-sentence confirmation Sharron will speak aloud.',
                },
                baseLayout: {
                  type: Type.STRING,
                  enum: ['studio', 'editorial', 'zine'],
                },
                themeName: { type: Type.STRING },
                moodNote: { type: Type.STRING },
                resetToDefault: { type: Type.BOOLEAN },
                isLight: { type: Type.BOOLEAN },
                bg: { type: Type.STRING },
                surface: { type: Type.STRING },
                surfaceAlt: { type: Type.STRING },
                border: { type: Type.STRING },
                text: { type: Type.STRING },
                muted: { type: Type.STRING },
                accent: { type: Type.STRING },
                fontDisplay: {
                  type: Type.STRING,
                  enum: ['grotesque', 'serif', 'mono'],
                },
                cornerStyle: {
                  type: Type.STRING,
                  enum: ['rounded', 'soft', 'sharp'],
                },
              },
              required: ['reply', 'baseLayout', 'themeName', 'moodNote', 'isLight', 'bg', 'surface', 'text', 'accent'],
            },
          },
        }),
      );

      const parsed = safeParseJsonObject(response.text ?? '');
      if (!parsed) {
        refundMonthlyQuota(consumedQuota.actorKey, 'themeRedesigns', consumedQuota.monthKey);
        res.status(502).json({
          error: 'Sharron could not build that theme redesign. Please try a shorter description.',
          code: 'INVALID_UPSTREAM_JSON',
        });
        return;
      }

      const theme = normalizeThemeSpec(parsed);
      const reply = sanitizeString(
        parsed.reply,
        240,
        `I redesigned your page in "${theme.themeName}" using the ${theme.baseLayout} layout.`,
      );

      res.json({ reply, theme });
    } catch (error) {
      if (consumedQuota) {
        refundMonthlyQuota(consumedQuota.actorKey, 'themeRedesigns', consumedQuota.monthKey);
      }
      console.error('Sharron theme redesign error:', error);
      sendSharronError(res, error, 'Unable to redesign the theme right now. Please retry.');
    }
  });

  // Catch-all for unknown /api/* routes (clean JSON 404 instead of SPA HTML)
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.', code: 'NOT_FOUND' });
  });

  // Vite dev middleware vs static production serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bandlinkz server listening on http://0.0.0.0:${PORT}`);
  });
}

void createServer();
