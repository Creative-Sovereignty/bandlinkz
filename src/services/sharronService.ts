import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  CustomThemeSpec,
  MemberAccountSwitches,
  PageTheme,
  PlanTier,
  SharronChatMessage,
  SharronOpportunityDoc,
  SharronProposedAction,
  SharronStatus,
} from '../types';

const CLIENT_TIMEOUT_MS = 30000;

export class SharronApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.name = 'SharronApiError';
    this.status = status;
    this.code = code;
  }
}

export interface SharronBriefingRequest {
  planTier: PlanTier;
  actorId?: string | null;
  bandName: string;
  location: string;
  genre: string;
  memberName: string;
  memberRole: string;
  tracks: string[];
  upcomingCities: string[];
  permissions: Pick<
    MemberAccountSwitches,
    'sharronEnabled' | 'sharronBookGigsEnabled' | 'sharronSendEpkEnabled' | 'sharronOutreachEnabled'
  >;
}

export interface SharronBriefingResponse {
  planTier: PlanTier;
  greeting: string;
  opportunities: SharronProposedAction[];
}

export interface SharronAgentResponse {
  reply: string;
  proposedActions: SharronProposedAction[];
  themeUpdate?: CustomThemeSpec | null;
}

export interface SharronThemeRedesignResponse {
  reply: string;
  theme: CustomThemeSpec;
}

function makeOpportunityId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `opp_${Date.now()}_${rand}`;
}

async function fetchJsonWithTimeout<T>(url: string, body: unknown): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new SharronApiError(
      'You appear to be offline. Reconnect to the internet and try again.',
      0,
      'OFFLINE',
    );
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;

    if (!response.ok) {
      const msg =
        typeof data.error === 'string' && data.error.trim().length > 0
          ? data.error
          : `Request to Sharron failed (${response.status}).`;
      const code = typeof data.code === 'string' ? data.code : 'API_ERROR';
      throw new SharronApiError(msg, response.status, code);
    }

    return data as T;
  } catch (error) {
    if (error instanceof SharronApiError) {
      throw error;
    }
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new SharronApiError(
        'Sharron took too long to respond. Please tap Retry.',
        504,
        'TIMEOUT',
      );
    }
    throw new SharronApiError(
      'Unable to connect to Sharron AI right now. Check your connection and retry.',
      0,
      'NETWORK_ERROR',
    );
  } finally {
    window.clearTimeout(timer);
  }
}

export function buildSovranlyIpUrl(params: {
  assetType?: string;
  title?: string;
  band?: string;
}): string {
  const url = new URL('https://sovranlyip.com/');
  url.searchParams.set('source', 'bandlinkz');
  if (params.assetType) {
    url.searchParams.set('assetType', params.assetType.slice(0, 60));
  }
  if (params.title) {
    url.searchParams.set('title', params.title.slice(0, 80));
  }
  if (params.band) {
    url.searchParams.set('artist', params.band.slice(0, 80));
  }
  return url.toString();
}

export async function fetchSharronBriefing(
  payload: SharronBriefingRequest,
): Promise<SharronBriefingResponse> {
  const data = await fetchJsonWithTimeout<{
    planTier?: PlanTier;
    greeting?: string;
    opportunities?: SharronProposedAction[];
  }>('/api/sharron/briefing', payload);

  return {
    planTier: data.planTier === 'pro' ? 'pro' : 'free',
    greeting: data.greeting || 'Sharron prepared fresh opportunities for your review.',
    opportunities: Array.isArray(data.opportunities) ? data.opportunities : [],
  };
}

export async function sendSharronAgentMessage(payload: {
  planTier: PlanTier;
  actorId?: string | null;
  message: string;
  history: Pick<SharronChatMessage, 'role' | 'text'>[];
  bandName: string;
  location: string;
  genre: string;
  memberName: string;
  memberRole: string;
  tracks: string[];
  permissions: Pick<
    MemberAccountSwitches,
    'sharronEnabled' | 'sharronBookGigsEnabled' | 'sharronSendEpkEnabled' | 'sharronOutreachEnabled'
  >;
}): Promise<SharronAgentResponse> {
  const data = await fetchJsonWithTimeout<{
    reply?: string;
    proposedActions?: SharronProposedAction[];
    themeUpdate?: CustomThemeSpec | null;
  }>('/api/sharron/agent', payload);

  return {
    reply: data.reply || '',
    proposedActions: Array.isArray(data.proposedActions) ? data.proposedActions : [],
    themeUpdate: data.themeUpdate ?? null,
  };
}

export async function speakWithSharron(
  text: string,
  planTier: PlanTier = 'pro',
  actorId?: string | null,
): Promise<{ audioBase64: string; mimeType: string }> {
  const data = await fetchJsonWithTimeout<{ audioBase64?: string; mimeType?: string }>(
    '/api/sharron/speak',
    { text, planTier, actorId: actorId ?? undefined },
  );
  if (!data.audioBase64) {
    throw new SharronApiError('Sharron voice returned empty audio.', 502, 'EMPTY_AUDIO');
  }
  return {
    audioBase64: data.audioBase64,
    mimeType: data.mimeType || 'audio/wav',
  };
}

export async function transcribeForSharron(
  audioBase64: string,
  mimeType: string,
  planTier: PlanTier = 'pro',
  actorId?: string | null,
): Promise<string> {
  const data = await fetchJsonWithTimeout<{ transcript?: string }>('/api/sharron/transcribe', {
    audioBase64,
    mimeType,
    planTier,
    actorId: actorId ?? undefined,
  });
  return (data.transcript || '').trim();
}

export async function redesignThemeWithSharron(
  instruction: string,
  currentLayout: PageTheme,
  planTier: PlanTier = 'free',
  actorId?: string | null,
): Promise<SharronThemeRedesignResponse> {
  const data = await fetchJsonWithTimeout<{
    reply?: string;
    theme?: CustomThemeSpec;
  }>('/api/sharron/redesign-theme', {
    instruction,
    currentLayout,
    planTier,
    actorId: actorId ?? undefined,
  });

  if (!data.theme) {
    throw new SharronApiError('Sharron could not generate a theme redesign.', 502, 'INVALID_THEME');
  }

  return {
    reply: data.reply || `Applied "${data.theme.themeName}" theme.`,
    theme: data.theme,
  };
}

export async function saveSharronOpportunity(
  uid: string,
  item: SharronProposedAction,
): Promise<SharronOpportunityDoc> {
  const id = makeOpportunityId();
  const path = `memberAccounts/${uid}/sharronInbox/${id}`;

  const docData: SharronOpportunityDoc = {
    id,
    uid,
    category: item.category,
    title: item.title.trim().slice(0, 120),
    summary: item.summary.trim().slice(0, 400),
    actionType: item.actionType,
    requiredPermission: item.requiredPermission,
    priority: item.priority,
    targetEntity: item.targetEntity.trim().slice(0, 120),
    locationOrChannel: item.locationOrChannel.trim().slice(0, 120),
    proposedFee: Math.max(0, Math.min(1000000, Math.round(Number(item.proposedFee) || 0))),
    draftText: item.draftText.trim().slice(0, 800),
    status: 'new',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'memberAccounts', uid, 'sharronInbox', id), docData);
    return docData;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSharronOpportunityStatus(
  uid: string,
  itemId: string,
  status: SharronStatus,
): Promise<void> {
  const path = `memberAccounts/${uid}/sharronInbox/${itemId}`;
  try {
    await updateDoc(doc(db, 'memberAccounts', uid, 'sharronInbox', itemId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
