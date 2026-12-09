import type { CustomThemeSpec } from '../types';

const OVERRIDE_CSS_VARS = [
  '--bz-font-display',
  '--bz-bg',
  '--bz-surface',
  '--bz-surface-alt',
  '--bz-input',
  '--bz-btn',
  '--bz-btn-hover',
  '--bz-border',
  '--bz-border-strong',
  '--bz-text',
  '--bz-text-sec',
  '--bz-muted',
  '--bz-accent',
  '--bz-accent-hover',
  '--bz-accent-fg',
  '--bz-footer',
  '--bz-inverted-bg',
  '--bz-inverted-fg',
  '--bz-radius-card',
  '--bz-radius-sub',
  '--bz-radius-ctrl',
  '--bz-shadow-accent',
] as const;

function parseHex(hex?: string): [number, number, number] | null {
  if (!hex || typeof hex !== 'string') return null;
  const clean = hex.trim();
  const match = /^#([0-9a-fA-F]{6})$/.exec(clean);
  if (!match) return null;
  const n = parseInt(match[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((c) => c.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function relativeLuminance(rgb: [number, number, number]): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(rgb[0]) + 0.7152 * toLinear(rgb[1]) + 0.0722 * toLinear(rgb[2]);
}

function contrastRatio(a: [number, number, number], b: [number, number, number]): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [bright, dark] = la > lb ? [la, lb] : [lb, la];
  return (bright + 0.05) / (dark + 0.05);
}

function shiftColor(rgb: [number, number, number], delta: number): string {
  return toHex(rgb[0] + delta, rgb[1] + delta, rgb[2] + delta);
}

export function clearCustomThemeFromDocument(): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  for (const prop of OVERRIDE_CSS_VARS) {
    root.style.removeProperty(prop);
  }
}

export function applyCustomThemeToDocument(spec: CustomThemeSpec | null): void {
  if (typeof document === 'undefined') return;
  clearCustomThemeFromDocument();

  if (!spec || spec.resetToDefault) {
    return;
  }

  const root = document.documentElement;
  const bgRgb = parseHex(spec.bg);
  const surfaceRgb = parseHex(spec.surface);
  const surfaceAltRgb = parseHex(spec.surfaceAlt);
  const borderRgb = parseHex(spec.border);
  const textRgb = parseHex(spec.text);
  const mutedRgb = parseHex(spec.muted);
  const accentRgb = parseHex(spec.accent);

  const inferredLight =
    typeof spec.isLight === 'boolean'
      ? spec.isLight
      : bgRgb
        ? relativeLuminance(bgRgb) > 0.42
        : spec.baseLayout === 'editorial';

  root.style.colorScheme = inferredLight ? 'light' : 'dark';

  if (bgRgb) {
    const bgHex = toHex(...bgRgb);
    root.style.setProperty('--bz-bg', bgHex);
    root.style.setProperty('--bz-footer', `rgba(${bgRgb[0]}, ${bgRgb[1]}, ${bgRgb[2]}, 0.94)`);
    root.style.setProperty('--bz-input', shiftColor(bgRgb, inferredLight ? -4 : 6));
  }

  if (surfaceRgb) {
    root.style.setProperty('--bz-surface', toHex(...surfaceRgb));
    root.style.setProperty('--bz-btn', shiftColor(surfaceRgb, inferredLight ? -12 : 12));
    root.style.setProperty('--bz-btn-hover', shiftColor(surfaceRgb, inferredLight ? -22 : 22));
  }

  if (surfaceAltRgb) {
    root.style.setProperty('--bz-surface-alt', toHex(...surfaceAltRgb));
  } else if (surfaceRgb) {
    root.style.setProperty('--bz-surface-alt', shiftColor(surfaceRgb, inferredLight ? -8 : -8));
  }

  if (borderRgb) {
    root.style.setProperty('--bz-border', toHex(...borderRgb));
    root.style.setProperty(
      '--bz-border-strong',
      shiftColor(borderRgb, inferredLight ? -28 : 34),
    );
  }

  // Enforce readable primary text contrast against bg
  const effectiveBg = bgRgb ?? (inferredLight ? [247, 246, 242] : [9, 9, 11]);
  if (textRgb && contrastRatio(textRgb, effectiveBg as [number, number, number]) >= 4.5) {
    const textHex = toHex(...textRgb);
    root.style.setProperty('--bz-text', textHex);
    root.style.setProperty('--bz-text-sec', shiftColor(textRgb, inferredLight ? 36 : -34));
    root.style.setProperty('--bz-inverted-bg', textHex);
    root.style.setProperty('--bz-inverted-fg', toHex(...(effectiveBg as [number, number, number])));
  } else if (bgRgb) {
    const safeText = inferredLight ? '#141413' : '#FAFAFA';
    const safeSec = inferredLight ? '#383632' : '#D4D4D8';
    root.style.setProperty('--bz-text', safeText);
    root.style.setProperty('--bz-text-sec', safeSec);
    root.style.setProperty('--bz-inverted-bg', safeText);
    root.style.setProperty('--bz-inverted-fg', toHex(...bgRgb));
  }

  if (mutedRgb && contrastRatio(mutedRgb, effectiveBg as [number, number, number]) >= 3.2) {
    root.style.setProperty('--bz-muted', toHex(...mutedRgb));
  } else if (bgRgb) {
    root.style.setProperty('--bz-muted', inferredLight ? '#5E5B54' : '#A1A1AA');
  }

  if (accentRgb) {
    const accentHex = toHex(...accentRgb);
    const accentLum = relativeLuminance(accentRgb);
    root.style.setProperty('--bz-accent', accentHex);
    root.style.setProperty('--bz-accent-hover', shiftColor(accentRgb, accentLum > 0.5 ? -16 : 18));
    root.style.setProperty('--bz-accent-fg', accentLum > 0.42 ? '#09090B' : '#FFFFFF');
    if (spec.baseLayout === 'zine') {
      root.style.setProperty('--bz-shadow-accent', `5px 5px 0px ${accentHex}`);
    }
  }

  if (spec.fontDisplay === 'serif') {
    root.style.setProperty('--bz-font-display', '"Fraunces", Georgia, serif');
  } else if (spec.fontDisplay === 'mono') {
    root.style.setProperty('--bz-font-display', '"JetBrains Mono", ui-monospace, monospace');
  } else if (spec.fontDisplay === 'grotesque') {
    root.style.setProperty('--bz-font-display', '"Bricolage Grotesque", system-ui, sans-serif');
  }

  if (spec.cornerStyle === 'sharp') {
    root.style.setProperty('--bz-radius-card', '0px');
    root.style.setProperty('--bz-radius-sub', '0px');
    root.style.setProperty('--bz-radius-ctrl', '0px');
  } else if (spec.cornerStyle === 'soft') {
    root.style.setProperty('--bz-radius-card', '0.5rem');
    root.style.setProperty('--bz-radius-sub', '0.375rem');
    root.style.setProperty('--bz-radius-ctrl', '0.375rem');
  } else if (spec.cornerStyle === 'rounded') {
    root.style.setProperty('--bz-radius-card', '1.5rem');
    root.style.setProperty('--bz-radius-sub', '1rem');
    root.style.setProperty('--bz-radius-ctrl', '0.75rem');
  }
}
