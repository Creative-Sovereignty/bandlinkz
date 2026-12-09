import { AnimatePresence, motion } from 'motion/react';
import { Check, LayoutTemplate, X } from 'lucide-react';
import type { PageTheme } from '../types';

export interface PageThemeOption {
  id: PageTheme;
  name: string;
  tagline: string;
  layoutNote: string;
  bgHex: string;
  surfaceHex: string;
  accentHex: string;
  textHex: string;
  borderHex: string;
}

export const PAGE_THEMES: PageThemeOption[] = [
  {
    id: 'studio',
    name: 'Dark Studio Grid',
    tagline: 'Obsidian canvas · Acid lime · Asymmetric sticky hero',
    layoutNote: 'Two-column studio split with sticky artist hero and stacked linktree.',
    bgHex: '#09090B',
    surfaceHex: '#18181D',
    accentHex: '#C22D4A',
    textHex: '#FAFAFA',
    borderHex: '#27272A',
  },
  {
    id: 'editorial',
    name: 'Minimal Editorial',
    tagline: 'Archival paper · Vermilion ink · Serif monograph',
    layoutNote: 'Centered magazine masthead, ruled editorial link index, and 3-column portraits.',
    bgHex: '#F7F6F2',
    surfaceHex: '#FFFFFF',
    accentHex: '#B83227',
    textHex: '#151412',
    borderHex: '#DDDAD0',
  },
  {
    id: 'zine',
    name: 'High-Contrast Zine',
    tagline: 'Pitch black · Gig-poster yellow · Sharp cut edges',
    layoutNote: 'Full-width brutalist poster banner above a 2-column numbered link grid.',
    bgHex: '#050505',
    surfaceHex: '#111113',
    accentHex: '#F2B705',
    textHex: '#FFFFFF',
    borderHex: '#F4F4F0',
  },
];

interface ThemePickerModalProps {
  open: boolean;
  activeTheme: PageTheme;
  onSelectTheme: (theme: PageTheme) => void;
  onClose: () => void;
}

function ThemeWireframePreview({ option }: { option: PageThemeOption }) {
  const radius =
    option.id === 'studio' ? '6px' : option.id === 'editorial' ? '3px' : '0px';

  if (option.id === 'editorial') {
    return (
      <div
        className="w-full h-24 p-2.5 flex flex-col gap-1.5 overflow-hidden border"
        style={{
          backgroundColor: option.bgHex,
          borderColor: option.borderHex,
          borderRadius: radius,
        }}
        aria-hidden="true"
      >
        <div
          className="w-full h-7 flex items-center justify-between px-2 border"
          style={{
            backgroundColor: option.surfaceHex,
            borderColor: option.borderHex,
            borderRadius: radius,
          }}
        >
          <div className="w-16 h-2" style={{ backgroundColor: option.textHex }} />
          <div className="w-6 h-2" style={{ backgroundColor: option.accentHex }} />
        </div>
        <div className="flex-1 flex flex-col justify-between py-0.5">
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="flex items-center justify-between pb-1 border-b last:border-b-0"
              style={{ borderColor: option.borderHex }}
            >
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-1.5" style={{ backgroundColor: option.accentHex }} />
                <div className="w-16 h-1.5 opacity-80" style={{ backgroundColor: option.textHex }} />
              </div>
              <div className="w-4 h-1.5 opacity-35" style={{ backgroundColor: option.textHex }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (option.id === 'zine') {
    return (
      <div
        className="w-full h-24 p-2.5 flex flex-col gap-2 overflow-hidden border-2"
        style={{
          backgroundColor: option.bgHex,
          borderColor: option.borderHex,
        }}
        aria-hidden="true"
      >
        <div
          className="w-full h-8 px-2 flex items-center justify-between border"
          style={{
            backgroundColor: option.surfaceHex,
            borderColor: option.accentHex,
            boxShadow: `2px 2px 0px ${option.accentHex}`,
          }}
        >
          <div className="w-20 h-2.5" style={{ backgroundColor: option.textHex }} />
          <div className="w-7 h-3" style={{ backgroundColor: option.accentHex }} />
        </div>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          {[0, 1, 2, 3].map((tile) => (
            <div
              key={tile}
              className="border px-1.5 flex items-center justify-between"
              style={{
                backgroundColor: option.surfaceHex,
                borderColor: '#3F3F46',
              }}
            >
              <div className="w-8 h-1.5" style={{ backgroundColor: option.textHex }} />
              <div className="w-2 h-1.5" style={{ backgroundColor: option.accentHex }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Dark Studio Grid wireframe
  return (
    <div
      className="w-full h-24 p-2.5 grid grid-cols-12 gap-2 overflow-hidden border"
      style={{
        backgroundColor: option.bgHex,
        borderColor: option.borderHex,
        borderRadius: radius,
      }}
      aria-hidden="true"
    >
      <div
        className="col-span-5 p-1.5 flex flex-col justify-end gap-1 border"
        style={{
          backgroundColor: option.surfaceHex,
          borderColor: option.borderHex,
          borderRadius: '4px',
        }}
      >
        <div className="w-10 h-1.5 rounded-sm" style={{ backgroundColor: option.accentHex }} />
        <div className="w-14 h-2 rounded-sm" style={{ backgroundColor: option.textHex }} />
      </div>
      <div className="col-span-7 flex flex-col justify-between gap-1">
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="flex-1 px-1.5 flex items-center justify-between border"
            style={{
              backgroundColor: option.surfaceHex,
              borderColor: row === 0 ? option.accentHex : option.borderHex,
              borderRadius: '4px',
            }}
          >
            <div className="w-12 h-1.5 rounded-sm" style={{ backgroundColor: option.textHex }} />
            <div
              className="w-2.5 h-1.5 rounded-sm"
              style={{ backgroundColor: row === 0 ? option.accentHex : '#52525B' }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ThemePickerModal({
  open,
  activeTheme,
  onSelectTheme,
  onClose,
}: ThemePickerModalProps) {
  if (!open) return null;

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="theme-picker-title"
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-2xl bg-bz-surface border border-bz-border bz-card p-6 sm:p-7 shadow-2xl space-y-6 max-h-[88vh] overflow-y-auto"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bz-ctrl bg-bz-accent/15 text-bz-accent flex items-center justify-center shrink-0">
                <LayoutTemplate className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-mono text-bz-accent">Page Theme & Layout</p>
                <h2
                  id="theme-picker-title"
                  className="font-display text-2xl font-extrabold text-bz-text leading-tight"
                >
                  Choose Your Bandlinkz Look
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close page theme picker"
              className="min-w-[44px] min-h-[44px] bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-bz-muted hover:text-bz-text flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <p className="text-sm text-bz-muted leading-relaxed">
            Pick a theme below to switch both the visual palette and page layout structure across
            Bandlinkz. Your choice saves automatically and can be changed anytime from the Menu.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {PAGE_THEMES.map((option) => {
              const selected = activeTheme === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onSelectTheme(option.id)}
                  aria-pressed={selected}
                  className={`p-3.5 bz-sub border text-left flex flex-col justify-between gap-3 transition-colors ${
                    selected
                      ? 'bg-bz-surface-alt border-bz-accent'
                      : 'bg-bz-input border-bz-border hover:border-bz-border-strong'
                  }`}
                >
                  <div className="space-y-3 w-full">
                    <ThemeWireframePreview option={option} />
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-base font-bold text-bz-text leading-snug">
                          {option.name}
                        </span>
                        {selected && <Check className="w-4 h-4 text-bz-accent shrink-0" />}
                      </div>
                      <p className="text-xs text-bz-muted leading-relaxed">{option.layoutNote}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-bz-border w-full">
                    <div className="flex items-center gap-1.5" aria-hidden="true">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-bz-border-strong"
                        style={{ backgroundColor: option.bgHex }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-bz-border-strong"
                        style={{ backgroundColor: option.surfaceHex }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-bz-border-strong"
                        style={{ backgroundColor: option.accentHex }}
                      />
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-bz-accent">
                      {selected ? 'Active' : 'Select'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex justify-end pt-1 border-t border-bz-border">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-6 py-2.5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-display font-bold text-sm transition-colors"
            >
              Done
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
