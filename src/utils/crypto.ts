export function generateCryptoHex(bytes = 12): string {
  try {
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      const arr = new Uint8Array(bytes);
      window.crypto.getRandomValues(arr);
      return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // Fallback below if Web Crypto is restricted
  }
  let out = '';
  for (let i = 0; i < bytes; i += 1) {
    out += Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, '0');
  }
  return out;
}

export function getDeviceFingerprint(): string {
  try {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 32) : 'browser';
    const lang = typeof navigator !== 'undefined' ? navigator.language : 'en';
    const source = `${ua}-${lang}`;
    let hash = 0;
    for (let i = 0; i < source.length; i += 1) {
      hash = (hash << 5) - hash + source.charCodeAt(i);
    }
    return `ZT-DEV-${Math.abs(hash).toString(16).toUpperCase().slice(0, 6) || '000001'}`;
  } catch {
    return 'ZT-DEV-BANDLZ';
  }
}

export function buildCashAppUrl(cashtag: string, amount?: number): string {
  const cleaned = cashtag.replace(/[^a-zA-Z0-9_$]/g, '');
  const rawTag = cleaned.startsWith('$') ? cleaned : `$${cleaned}`;
  const tag = rawTag.length > 1 ? rawTag : '$Bandlinkz';
  if (typeof amount === 'number' && Number.isFinite(amount) && amount > 0) {
    return `https://cash.app/${encodeURIComponent(tag)}/${amount.toFixed(2)}`;
  }
  return `https://cash.app/${encodeURIComponent(tag)}`;
}

export function formatCurrency(amount: number): string {
  const safeAmount = typeof amount === 'number' && Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(safeAmount);
}

export function formatSeconds(sec: number): string {
  const safe = typeof sec === 'number' && Number.isFinite(sec) ? sec : 0;
  const s = Math.max(0, Math.min(30, Math.floor(safe)));
  return `0:${s < 10 ? '0' : ''}${s}`;
}

/**
 * Resilient clipboard helper that handles iframe permission policies gracefully.
 */
export async function copyTextSafe(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to legacy textarea copy below
  }

  try {
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function safeGetStorage<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeSetStorage(key: string, value: unknown): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
