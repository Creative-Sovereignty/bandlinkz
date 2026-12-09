import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type { PageId } from '../types';

interface GettingStartedModalProps {
  open: boolean;
  isSignedIn: boolean;
  onClose: () => void;
  onNavigate: (page: PageId) => void;
}

const STEPS = [
  {
    icon: Compass,
    eyebrow: 'Step 1 of 4',
    title: 'Navigate from the Bottom Footer',
    body: 'Bandlinkz keeps the top of every page clean. Use the bottom footer bar to tap Back through your history, control 30-second song previews, or open the Menu drawer to jump to any section or switch page themes.',
    actionLabel: null as string | null,
    actionPage: null as PageId | null,
  },
  {
    icon: ShieldCheck,
    eyebrow: 'Step 2 of 4',
    title: 'Start with a Clean Member Account',
    body: 'Sign in with Google inside Member Accounts to create your private band profile. Every new account begins completely blank with zero placeholder text and every optional switch turned OFF.',
    actionLabel: 'Open Member Accounts',
    actionPage: 'auth' as PageId,
  },
  {
    icon: SlidersHorizontal,
    eyebrow: 'Step 3 of 4',
    title: 'Turn On Only What You Need',
    body: 'Inside your account settings, toggle ON only the tools you want active—such as Cash App payouts, Web3 wallet verification, collaboration alerts, step-up approval, or public profile publishing.',
    actionLabel: null as string | null,
    actionPage: null as PageId | null,
  },
  {
    icon: Sparkles,
    eyebrow: 'Step 4 of 4',
    title: 'Publish Your Band Showcase',
    body: 'Once your account is active and linked to a lineup slot, fill in your own stage name, position, bio, and equipment list to publish live updates across your Bandlinkz hub.',
    actionLabel: 'Explore Mini Shop & Discography',
    actionPage: 'discography' as PageId,
  },
];

export function GettingStartedModal({
  open,
  isSignedIn,
  onClose,
  onNavigate,
}: GettingStartedModalProps) {
  const [stepIdx, setStepIdx] = useState(0);

  if (!open) return null;

  const current = STEPS[stepIdx];
  const Icon = current.icon;
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === STEPS.length - 1;

  const handleFinish = () => {
    setStepIdx(0);
    onClose();
  };

  const handleStepAction = () => {
    if (!current.actionPage) return;
    const target = current.actionPage;
    setStepIdx(0);
    onClose();
    onNavigate(target);
  };

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="getting-started-title"
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6"
        onClick={handleFinish}
      >
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.98 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md bz-card bg-bz-surface border border-bz-border p-6 sm:p-7 shadow-2xl space-y-6"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bz-ctrl bg-bz-accent/15 text-bz-accent flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-mono text-bz-accent">Getting Started</p>
                <p className="text-xs text-bz-muted mt-0.5 tabular-nums">{current.eyebrow}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleFinish}
              aria-label="Close Getting Started walkthrough"
              className="min-w-[44px] min-h-[44px] bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-bz-muted hover:text-bz-text flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Step Content */}
          <div className="space-y-2.5">
            <h2
              id="getting-started-title"
              className="font-display text-2xl font-extrabold text-bz-text leading-tight"
            >
              {current.title}
            </h2>
            <p className="text-sm text-bz-text-sec leading-relaxed">{current.body}</p>
          </div>

          {/* Optional Direct Shortcut */}
          {current.actionLabel && current.actionPage && (
            <button
              type="button"
              onClick={handleStepAction}
              className="w-full min-h-[44px] px-4 py-2.5 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text text-xs font-semibold flex items-center justify-between transition-colors"
            >
              <span>
                {current.actionPage === 'auth' && isSignedIn
                  ? 'Go to My Member Account'
                  : current.actionLabel}
              </span>
              <ArrowRight className="w-4 h-4 text-bz-accent" />
            </button>
          )}

          {/* Progress Dots */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {STEPS.map((s, idx) => (
                <button
                  key={s.title}
                  type="button"
                  onClick={() => setStepIdx(idx)}
                  aria-label={`Go to step ${idx + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    idx === stepIdx ? 'w-6 bg-bz-accent' : 'w-2 bg-bz-border-strong'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={handleFinish}
              className="text-xs font-medium text-bz-muted hover:text-bz-text min-h-[36px] px-2 transition-colors"
            >
              Skip
            </button>
          </div>

          {/* Navigation Controls */}
          <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-bz-border">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => setStepIdx((prev) => Math.max(0, prev - 1))}
              className="min-h-[44px] px-4 py-2.5 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-bz-text text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            {isLast ? (
              <button
                type="button"
                onClick={handleFinish}
                className="min-h-[44px] px-4 py-2.5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>Done</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIdx((prev) => Math.min(STEPS.length - 1, prev + 1))}
                className="min-h-[44px] px-4 py-2.5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Next</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
