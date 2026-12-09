import { ArrowRight, Bot, Sparkles, X } from 'lucide-react';
import type { SharronOpportunityDoc } from '../types';
import { formatCurrency } from '../utils/crypto';

interface SharronBriefingModalProps {
  open: boolean;
  greeting: string | null;
  opportunities: SharronOpportunityDoc[];
  isLoading: boolean;
  onOpenSharron: () => void;
  onClose: () => void;
}

export function SharronBriefingModal({
  open,
  greeting,
  opportunities,
  isLoading,
  onOpenSharron,
  onClose,
}: SharronBriefingModalProps) {
  if (!open) return null;

  const openItems = opportunities
    .filter((o) => o.status === 'new' || o.status === 'approved')
    .slice(0, 3);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sharron-briefing-title"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-bz-surface border border-bz-border rounded-t-3xl sm:rounded-3xl p-6 sm:p-7 space-y-5 shadow-2xl max-h-[88vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4 border-b border-bz-border pb-4">
          <div className="space-y-1">
            <p className="text-xs font-mono text-bz-accent inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Sharron · Sign-In Opportunity Briefing</span>
            </p>
            <h2
              id="sharron-briefing-title"
              className="font-display text-2xl font-extrabold text-bz-text"
            >
              Fresh Opportunities Ready
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Sharron briefing"
            className="min-w-[40px] min-h-[40px] bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-bz-text flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isLoading ? (
          <div className="p-6 bz-sub bg-bz-input border border-bz-border text-center space-y-2">
            <Bot className="w-6 h-6 text-bz-accent mx-auto animate-pulse" />
            <p className="text-sm font-semibold text-bz-text">
              Sharron is scanning gig, press, and expansion leads...
            </p>
            <p className="text-xs text-bz-muted">
              No actions are executed until you review and approve them.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {greeting && (
              <p className="text-sm text-bz-text-sec leading-relaxed">{greeting}</p>
            )}

            <div className="space-y-2.5">
              {openItems.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 bz-sub bg-bz-input border border-bz-border space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-bz-accent font-bold uppercase">{item.category}</span>
                    {item.proposedFee > 0 ? (
                      <span className="text-bz-cash-text font-bold tabular-nums">
                        Est. {formatCurrency(item.proposedFee)}
                      </span>
                    ) : (
                      <span className="text-bz-muted truncate">{item.locationOrChannel}</span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-bz-text">{item.title}</p>
                  <p className="text-xs text-bz-muted line-clamp-2 leading-relaxed">
                    {item.summary}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-bz-border">
          <button
            type="button"
            onClick={onOpenSharron}
            className="flex-1 min-h-[44px] px-4 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
          >
            <span>Open Sharron Manager</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text text-sm font-medium transition-colors"
          >
            Later
          </button>
        </div>
      </div>
    </div>
  );
}
