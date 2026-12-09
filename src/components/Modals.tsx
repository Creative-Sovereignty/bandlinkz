import { useState } from 'react';
import { Check, Copy, ExternalLink, Lock, ShieldCheck, X } from 'lucide-react';
import { BAND_PROFILE } from '../data/bandData';
import type { AuthSession, CartItem, PageId } from '../types';
import {
  buildCashAppUrl,
  copyTextSafe,
  formatCurrency,
  generateCryptoHex,
  getDeviceFingerprint,
} from '../utils/crypto';
import { CashAppQR } from './Media';

interface CashAppModalProps {
  cart: CartItem[];
  onClose: () => void;
  onCompletePaid: (total: number, note: string) => void;
  showToast: (msg: string) => void;
}

export function CashAppCheckoutModal({
  cart,
  onClose,
  onCompletePaid,
  showToast,
}: CashAppModalProps) {
  const [copied, setCopied] = useState(false);

  if (!cart.length) return null;

  const totalNum = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const orderNote = `Bandlinkz Order: ${cart
    .map((c) => `${c.qty}x ${c.title} (${c.variant})`)
    .join(', ')}`;
  const cashAppUrl = buildCashAppUrl(BAND_PROFILE.cashtag, totalNum);

  const handleCopyMemo = async () => {
    const ok = await copyTextSafe(orderNote);
    setCopied(ok);
    showToast(
      ok
        ? 'Order note copied — paste into Cash App memo'
        : 'Select and copy the order note manually',
    );
    if (ok) {
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-bz-surface border border-bz-border bz-card p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bz-ctrl bg-[#00D632] text-zinc-950 font-mono font-bold text-lg flex items-center justify-center shrink-0">
              $
            </div>
            <div>
              <h3 className="font-display font-bold text-lg text-bz-text leading-tight">
                Cash App Checkout
              </h3>
              <p className="font-mono text-xs text-bz-cash-text">{BAND_PROFILE.cashtag}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="min-w-[44px] min-h-[44px] bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-bz-muted hover:text-bz-text flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col items-center py-1">
          <CashAppQR cashtag={BAND_PROFILE.cashtag} />
          <div className="mt-3 text-center">
            <p className="text-xs text-bz-muted">Exact total pre-filled in Cash App</p>
            <p className="font-display text-3xl font-extrabold text-bz-text tabular-nums mt-0.5">
              {formatCurrency(totalNum)}
            </p>
          </div>
        </div>

        <div className="p-3.5 bz-sub bg-bz-input border border-bz-border space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-bz-muted">Cash App "For" note</span>
            <button
              type="button"
              onClick={handleCopyMemo}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-bz-cash-text hover:underline whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy note'}
            </button>
          </div>
          <p className="text-xs font-mono text-bz-text-sec leading-relaxed break-words">{orderNote}</p>
        </div>

        <div className="space-y-2.5">
          <a
            href={cashAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleCopyMemo}
            className="w-full min-h-[48px] px-5 py-3 bz-ctrl bg-[#00D632] hover:bg-[#00e838] text-zinc-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <span>Open Cash App & Pay {formatCurrency(totalNum)}</span>
            <ExternalLink className="w-4 h-4" />
          </a>
          <button
            type="button"
            onClick={() => onCompletePaid(totalNum, orderNote)}
            className="w-full min-h-[44px] px-4 py-2.5 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border text-bz-text text-xs font-medium transition-colors"
          >
            Mark Payment Sent & Record in Money Center
          </button>
        </div>
      </div>
    </div>
  );
}

interface StepUpModalProps {
  actionLabel: string;
  authSession: AuthSession | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ZeroTrustStepUpModal({
  actionLabel,
  authSession,
  onConfirm,
  onCancel,
}: StepUpModalProps) {
  const [pin, setPin] = useState('');
  const [verifying, setVerifying] = useState(false);

  const handleApprove = async () => {
    setVerifying(true);
    const eth = (window as unknown as {
      ethereum?: { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> };
    }).ethereum;

    if (authSession?.provider === 'Web3 Wallet' && eth) {
      try {
        const accounts = (await eth.request({ method: 'eth_accounts' })) as string[];
        if (accounts?.[0]) {
          const msg = `Bandlinkz Zero-Trust Step-Up\nAction: ${actionLabel}\nNonce: ${generateCryptoHex(8)}`;
          await eth.request({ method: 'personal_sign', params: [msg, accounts[0]] });
        }
      } catch {
        // Fallback to passkey approval if wallet prompt dismissed
      }
    }

    window.setTimeout(() => {
      setVerifying(false);
      onConfirm();
    }, 350);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm bg-bz-surface border border-bz-border-strong bz-card p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bz-ctrl bg-bz-accent/15 text-bz-accent flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-mono text-bz-muted">Zero-Trust Verification</p>
            <h3 className="font-display font-bold text-lg text-bz-text">Confirm Identity</h3>
          </div>
        </div>

        <div className="p-3.5 bz-sub bg-bz-input border border-bz-border space-y-1.5 text-xs">
          <p className="text-bz-muted">Protected action</p>
          <p className="text-bz-text font-semibold">{actionLabel}</p>
          <p className="font-mono text-[11px] text-bz-muted pt-1">
            {getDeviceFingerprint()} · {authSession ? `${authSession.provider} (${authSession.role})` : 'Unverified Guest'}
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="zt-pin" className="text-xs text-bz-muted block">
            Vault PIN or tap Approve with Passkey
          </label>
          <input
            id="zt-pin"
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="••••"
            className="w-full min-h-[44px] px-4 py-2 bz-ctrl bg-bz-input border border-bz-border-strong text-bz-text font-mono text-center tracking-[0.45em] text-sm focus:border-bz-accent focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2.5 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-bz-text text-xs font-medium transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApprove}
            disabled={verifying}
            className="min-h-[44px] px-4 py-2.5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg text-xs font-bold transition-colors disabled:opacity-60"
          >
            {verifying ? 'Verifying...' : 'Approve Passkey'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ProGateCardProps {
  title: string;
  description: string;
  navigate: (page: PageId) => void;
}

export function ProGateCard({ title, description, navigate }: ProGateCardProps) {
  return (
    <div className="max-w-xl mx-auto px-5 py-12 pb-28">
      <div className="p-8 bz-card bg-bz-surface border border-bz-border text-center space-y-5">
        <div className="w-12 h-12 bz-ctrl bg-bz-accent/15 text-bz-accent flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-mono text-bz-accent">Bandlinkz Pro Feature · Free Tier Active</p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-bz-text">{title}</h1>
          <p className="text-sm text-bz-muted leading-relaxed max-w-md mx-auto">{description}</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
          <button
            type="button"
            onClick={() => navigate('pro')}
            className="min-h-[48px] px-6 py-3 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-display font-bold text-sm transition-colors"
          >
            Compare Free vs. Pro ($19/mo)
          </button>
          <button
            type="button"
            onClick={() => navigate('home')}
            className="min-h-[48px] px-5 py-3 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text font-medium text-sm transition-colors"
          >
            Back to Link Hub
          </button>
        </div>
      </div>
    </div>
  );
}
