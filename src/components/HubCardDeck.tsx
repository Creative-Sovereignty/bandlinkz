import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  List,
  RotateCw,
} from 'lucide-react';
import type { PageId, PageTheme } from '../types';
import { SafeImage } from './Media';

export interface HubDeckCard {
  id: string;
  page: PageId;
  param?: string | null;
  kicker: string;
  title: string;
  subtitle: string;
  meta: string;
  ctaLabel: string;
  image?: string;
  highlight?: boolean;
}

export interface HubDeckGroup {
  id: 'explore' | 'roster' | 'studio';
  label: string;
  cards: HubDeckCard[];
}

interface HubCardDeckProps {
  groups: HubDeckGroup[];
  pageTheme: PageTheme;
  onOpenPage: (page: PageId, param?: string | null) => void;
  footerAction?: {
    label: string;
    onClick: () => void;
  };
}

export function HubCardDeck({
  groups,
  pageTheme,
  onOpenPage,
  footerAction,
}: HubCardDeckProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeGroupId, setActiveGroupId] = useState<HubDeckGroup['id']>(
    groups[0]?.id ?? 'explore',
  );
  const [indices, setIndices] = useState<Record<HubDeckGroup['id'], number>>({
    explore: 0,
    roster: 0,
    studio: 0,
  });
  const [direction, setDirection] = useState<1 | -1>(1);
  const [showAllIndex, setShowAllIndex] = useState(false);

  const activeGroup = groups.find((g) => g.id === activeGroupId) ?? groups[0];
  const cards = activeGroup?.cards ?? [];
  const total = cards.length;
  const currentIdx = total > 0 ? (indices[activeGroup.id] ?? 0) % total : 0;

  const rotateBy = (delta: 1 | -1) => {
    if (total <= 1) return;
    setDirection(delta);
    setIndices((prev) => ({
      ...prev,
      [activeGroup.id]: ((prev[activeGroup.id] ?? 0) + delta + total) % total,
    }));
  };

  const selectGroup = (id: HubDeckGroup['id']) => {
    setActiveGroupId(id);
    setShowAllIndex(false);
  };

  if (total === 0) return null;

  const frontCard = cards[currentIdx];
  const peek1 = total > 1 ? cards[(currentIdx + 1) % total] : null;
  const peek2 = total > 2 ? cards[(currentIdx + 2) % total] : null;

  const isZine = pageTheme === 'zine';
  const isEditorial = pageTheme === 'editorial';

  const cardSurfaceClass = isZine
    ? 'bz-card-accent bg-bz-surface border-bz-border-strong'
    : 'bz-card bg-bz-surface border border-bz-border';

  return (
    <div className="space-y-4">
      {/* Top Row: Minimalist Deck Selector + Index Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          role="tablist"
          aria-label="Hub card stacks"
          className="inline-flex items-center gap-1 p-1 bz-ctrl bg-bz-surface border border-bz-border"
        >
          {groups.map((group) => {
            const active = group.id === activeGroup.id;
            return (
              <button
                key={group.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectGroup(group.id)}
                className={`min-h-[38px] px-3.5 bz-ctrl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-bz-accent text-bz-accent-fg'
                    : 'text-bz-muted hover:text-bz-text'
                }`}
              >
                {group.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowAllIndex((prev) => !prev)}
          aria-expanded={showAllIndex}
          className="min-h-[38px] px-3 bz-ctrl bg-bz-surface border border-bz-border hover:border-bz-accent text-xs font-mono text-bz-muted hover:text-bz-text inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <List className="w-3.5 h-3.5 text-bz-accent" />
          <span>{showAllIndex ? 'Deck View' : `All (${total})`}</span>
        </button>
      </div>

      {/* Interactive Tap-to-Rotate Stacked Card Deck */}
      {!showAllIndex ? (
        <div className="space-y-3.5">
          <div className="relative pt-1 pb-7 select-none">
            {/* Back Card (3rd in stack) */}
            {peek2 && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-4 top-5 bottom-1 ${cardSurfaceClass} opacity-40 transition-transform duration-200`}
                style={{ transform: 'translateY(14px) scale(0.93)' }}
              />
            )}

            {/* Middle Card (2nd in stack) */}
            {peek1 && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-2 top-3 bottom-3 ${cardSurfaceClass} opacity-70 transition-transform duration-200`}
                style={{ transform: 'translateY(7px) scale(0.965)' }}
              />
            )}

            {/* Active Front Card — Tap or Swipe to Rotate */}
            <AnimatePresence mode="popLayout" initial={false} custom={direction}>
              <motion.div
                key={`${activeGroup.id}-${frontCard.id}`}
                custom={direction}
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : {
                        opacity: 0,
                        scale: 0.96,
                        y: 12,
                        rotate: direction > 0 ? 1.5 : -1.5,
                      }
                }
                animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : {
                        opacity: 0,
                        x: direction > 0 ? -42 : 42,
                        rotate: direction > 0 ? -4 : 4,
                        scale: 0.96,
                      }
                }
                transition={{
                  duration: prefersReducedMotion ? 0.12 : 0.24,
                  ease: [0.16, 1, 0.3, 1],
                }}
                drag={prefersReducedMotion ? false : 'x'}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.22}
                onDragEnd={(_event, info) => {
                  if (info.offset.x < -45) {
                    rotateBy(1);
                  } else if (info.offset.x > 45) {
                    rotateBy(-1);
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label={`${frontCard.title}. Tap to rotate to next card.`}
                onClick={() => rotateBy(1)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    rotateBy(1);
                  } else if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    rotateBy(-1);
                  }
                }}
                className={`relative z-10 cursor-pointer ${cardSurfaceClass} ${
                  frontCard.highlight ? 'border-bz-accent' : 'hover:border-bz-border-strong'
                } overflow-hidden transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bz-accent`}
              >
                <div className="p-5 sm:p-6 min-h-[256px] sm:min-h-[272px] flex flex-col justify-between gap-5">
                  {/* Card Top Metadata (Zero Pills — Clean Unboxed Mono) */}
                  <div className="flex items-center justify-between gap-3 text-xs font-mono">
                    <span className="text-bz-accent font-semibold truncate">
                      {String(currentIdx + 1).padStart(2, '0')} / {String(total).padStart(2, '0')} ·{' '}
                      {frontCard.kicker}
                    </span>
                    <span className="text-bz-muted inline-flex items-center gap-1.5 shrink-0">
                      <RotateCw className="w-3.5 h-3.5 text-bz-accent" />
                      <span>Tap to rotate</span>
                    </span>
                  </div>

                  {/* Card Main Content (Optional Portrait for Lineup Cards) */}
                  <div
                    className={`flex items-center gap-4 ${
                      isEditorial && !frontCard.image ? 'text-center justify-center' : ''
                    }`}
                  >
                    {frontCard.image && (
                      <div className="w-20 h-24 sm:w-24 sm:h-28 bz-sub overflow-hidden border border-bz-border bg-bz-input shrink-0">
                        <SafeImage
                          src={frontCard.image}
                          alt={frontCard.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className={`space-y-2 min-w-0 ${isEditorial && !frontCard.image ? 'max-w-lg' : 'flex-1'}`}>
                      <h2
                        className={`font-display text-2xl sm:text-3xl font-extrabold text-bz-text tracking-tight leading-tight ${
                          isZine ? 'uppercase' : ''
                        }`}
                      >
                        {frontCard.title}
                      </h2>
                      <p className="text-sm text-bz-text-sec leading-relaxed line-clamp-3">
                        {frontCard.subtitle}
                      </p>
                    </div>
                  </div>

                  {/* Card Bottom Action Row */}
                  <div className="pt-4 border-t border-bz-border flex items-center justify-between gap-3">
                    <span className="text-xs font-mono text-bz-muted truncate">
                      {frontCard.meta}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenPage(frontCard.page, frontCard.param ?? null);
                      }}
                      className="min-h-[44px] px-4 py-2 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>{frontCard.ctaLabel}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Deck Controls & Up-Next Hint */}
          <div className="flex items-center justify-between gap-3 pt-0.5">
            <div className="min-w-0 flex items-center gap-3">
              {/* Progress Hairline Track */}
              <div className="flex items-center gap-1" aria-hidden="true">
                {cards.map((c, idx) => (
                  <button
                    key={c.id}
                    type="button"
                    tabIndex={-1}
                    onClick={() => {
                      setDirection(idx >= currentIdx ? 1 : -1);
                      setIndices((prev) => ({ ...prev, [activeGroup.id]: idx }));
                    }}
                    className={`h-1.5 transition-all ${
                      idx === currentIdx
                        ? 'w-6 bg-bz-accent'
                        : 'w-2 bg-bz-border-strong hover:bg-bz-muted'
                    }`}
                  />
                ))}
              </div>
              {peek1 && (
                <span className="text-xs text-bz-muted truncate hidden sm:inline">
                  Next: <span className="text-bz-text-sec">{peek1.title}</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => rotateBy(-1)}
                aria-label="Previous card"
                className="min-w-[44px] min-h-[44px] bz-ctrl bg-bz-surface border border-bz-border hover:border-bz-accent text-bz-text flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => rotateBy(1)}
                aria-label="Next card"
                className="min-w-[44px] min-h-[44px] bz-ctrl bg-bz-surface border border-bz-border hover:border-bz-accent text-bz-text flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {footerAction && activeGroup.id === 'studio' && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={footerAction.onClick}
                className="text-xs font-semibold text-bz-accent hover:underline"
              >
                {footerAction.label}
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Optional Quick-Scan List View for All Cards in the Selected Stack */
        <div className="bz-card bg-bz-surface border border-bz-border divide-y divide-bz-border overflow-hidden">
          {cards.map((card, idx) => (
            <button
              key={card.id}
              type="button"
              onClick={() => onOpenPage(card.page, card.param ?? null)}
              className="w-full min-h-[60px] px-4 sm:px-5 py-3.5 hover:bg-bz-surface-alt text-left flex items-center justify-between gap-3.5 transition-colors group"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                {card.image ? (
                  <SafeImage
                    src={card.image}
                    alt={card.title}
                    className="w-10 h-10 bz-ctrl object-cover shrink-0 border border-bz-border"
                  />
                ) : (
                  <span className="font-mono text-xs text-bz-accent tabular-nums shrink-0">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                )}
                <div className="min-w-0">
                  <p className="font-display text-sm sm:text-base font-bold text-bz-text group-hover:text-bz-accent transition-colors truncate">
                    {card.title}
                  </p>
                  <p className="text-xs text-bz-muted truncate">{card.subtitle}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-mono text-bz-muted hidden sm:inline">
                  {card.meta}
                </span>
                <ChevronRight className="w-4 h-4 text-bz-muted group-hover:text-bz-accent transition-colors" />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
