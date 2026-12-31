import githubDarkCss from 'highlight.js/styles/github-dark.css?raw';
import githubLightCss from 'highlight.js/styles/github.css?raw';

export type ThemeMode = 'dark' | 'light';

export type MermaidVariableOverrides = Record<string, string | number | boolean>;

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface DmsDankColor {
  dark?: string;
  light?: string;
  default?: string;
}

export interface ParsedDmsTheme {
  mode: ThemeMode;
  colors: {
    dark: Record<string, string>;
    light: Record<string, string>;
  };
  dank16: Record<string, DmsDankColor | string>;
}

export interface AppTheme {
  source: 'default' | 'dms';
  mode: ThemeMode;
  highlightMode: ThemeMode;
  cssVars: Record<string, string>;
  mermaidVariables?: MermaidVariableOverrides;
  mermaidCacheKey: string;
}

export interface PdfPalette {
  bg: string;
  text: string;
  heading: string;
  hBorder: string;
  codeBg: string;
  codeBorder: string;
  codeColor: string;
  linkColor: string;
  blockquoteBg: string;
  blockquoteBorder: string;
  blockquoteColor: string;
  tableHeaderBg: string;
  tableBorder: string;
  katexColor: string;
  checkboxBorder: string;
  checkboxBg: string;
  checkboxCheckedBg: string;
  checkboxCheckColor: string;
  highlightMode: ThemeMode;
  mermaidTheme: ThemeMode;
  mermaidOverrides?: MermaidVariableOverrides;
  mermaidCacheKey: string;
}

interface DmsTokens {
  surface: string;
  surfaceLow: string;
  surfaceContainer: string;
  surfaceHigh: string;
  surfaceHighest: string;
  surfaceLowest: string;
  onSurface: string;
  onSurfaceVar: string;
  outline: string;
  outlineVar: string;
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  tertiary: string;
  onTertiary: string;
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
  scrim: string;
  success: string;
  warning: string;
  body: string;
  outlineText: string;
  muted: string;
  subtle: string;
  dim: string;
  faint: string;
}

/** CSS custom properties that hold the default dark cyan theme in style.css. */
export const DEFAULT_CSS_VARS: Record<string, string> = {
  '--bg-app': '#141414',
  '--bg-canvas': '#1A1A1A',
  '--bg-elevated': '#181818',
  '--bg-panel': '#1E1E1E',
  '--bg-inset': '#0F0F0F',
  '--bg-icon-tile': 'rgba(255, 255, 255, 0.06)',
  '--bg-blockquote': 'rgba(14, 42, 56, 0.2)',
  '--bg-block-header': 'rgba(0, 0, 0, 0.2)',
  '--bg-card-header': 'rgba(0, 0, 0, 0.22)',
  '--bg-overlay': 'rgba(8, 8, 8, 0.72)',
  '--bg-lightbox-overlay': 'rgba(10, 10, 10, 0.94)',
  '--bg-table-stripe': 'rgba(255, 255, 255, 0.015)',
  '--bg-error': 'rgba(248, 113, 113, 0.08)',
  '--bg-checkbox': '#141414',
  '--border-color': '#2A2A2A',
  '--border-subtle': 'rgba(42, 42, 42, 0.6)',
  '--border-strong': '#2E2E2E',
  '--border-active': 'rgba(255, 255, 255, 0.25)',
  '--border-active-hover': 'rgba(255, 255, 255, 0.4)',
  '--border-input': '#484848',
  '--border-editor': '#FFFFFF',
  '--border-line': 'rgba(255, 255, 255, 0.15)',
  '--border-icon-tile': 'rgba(255, 255, 255, 0.16)',
  '--border-open-btn': 'rgba(255, 255, 255, 0.22)',
  '--border-open-btn-hover': 'rgba(255, 255, 255, 0.45)',
  '--border-version-pill': 'rgba(56, 189, 248, 0.25)',
  '--border-error': 'rgba(248, 113, 113, 0.25)',
  '--hover-1': 'rgba(255, 255, 255, 0.02)',
  '--hover-2': 'rgba(255, 255, 255, 0.04)',
  '--hover-3': 'rgba(255, 255, 255, 0.05)',
  '--hover-4': 'rgba(255, 255, 255, 0.07)',
  '--hover-5': 'rgba(255, 255, 255, 0.08)',
  '--hover-6': 'rgba(255, 255, 255, 0.1)',
  '--hover-7': 'rgba(255, 255, 255, 0.15)',
  '--active-bg': 'rgba(255, 255, 255, 0.12)',
  '--active-hover-bg': 'rgba(255, 255, 255, 0.18)',
  '--text-active': '#EDEDED',
  '--text-body': '#D4D4D4',
  '--text-h3': '#E5E5E5',
  '--text-muted': '#8E8E8E',
  '--text-outline': '#A3A3A3',
  '--text-pill': '#38BDF8',
  '--bg-pill': '#0E2A38',
  '--status-dot': '#6B7280',
  '--text-bright': '#FFFFFF',
  '--text-subtle': '#737373',
  '--text-dim': '#888888',
  '--text-faint': '#666666',
  '--text-code': '#E2E8F0',
  '--text-katex': '#F3F4F6',
  '--text-success': '#38BDF8',
  '--text-warning': '#F59E0B',
  '--text-error': '#F87171',
  '--text-error-message': '#FCA5A5',
  '--accent-contrast': '#0E2A38',
  '--checkbox-check-icon':
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%230E2A38' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='20 6 9 17 4 12'%3E%3C/polyline%3E%3C/svg%3E\")",
  '--search-match-bg': 'rgba(234, 179, 8, 0.35)',
  '--search-match-text': '#FEF08A',
  '--search-active-bg': '#F59E0B',
  '--search-active-text': '#000000',
  '--kbd-bg': '#222222',
  '--kbd-border': '#333333',
  '--kbd-text': '#AAAAAA',
  '--splash-progress-track': '#222222',
  '--splash-shimmer': '#FFFFFF',
};

const THEME_CSS_VAR_NAMES = Object.keys(DEFAULT_CSS_VARS);

const DMS_HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeHex(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!DMS_HEX_RE.test(trimmed)) return null;
  let hex = trimmed.slice(1);
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  return `#${hex.toLowerCase()}`;
}

function sanitizeColors(value: unknown): Record<string, string> | null {
  if (!isRecord(value)) return null;
  const result: Record<string, string> = {};
  for (const [key, raw] of Object.entries(value)) {
    const hex = normalizeHex(raw);
    if (hex) result[key] = hex;
  }
  if (!result.surface_container || !result.on_surface) return null;
  return result;
}

/** Validates and normalizes the JSON returned by `get_dms_theme`. */
export function parseDmsTheme(raw: unknown): ParsedDmsTheme | null {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!isRecord(value)) return null;

  const colors = isRecord(value.colors) ? value.colors : null;
  if (!colors) return null;
  const dark = sanitizeColors(colors.dark);
  const light = sanitizeColors(colors.light);
  if (!dark || !light) return null;

  const mode: ThemeMode = value.mode === 'light' ? 'light' : 'dark';

  const dank16: Record<string, DmsDankColor | string> = {};
  if (isRecord(value.dank16)) {
    for (const [key, entry] of Object.entries(value.dank16)) {
      if (typeof entry === 'string') {
        const hex = normalizeHex(entry);
        if (hex) dank16[key] = hex;
      } else if (isRecord(entry)) {
        const parsed: DmsDankColor = {};
        const darkHex = normalizeHex(entry.dark);
        const lightHex = normalizeHex(entry.light);
        const defaultHex = normalizeHex(entry.default);
        if (darkHex) parsed.dark = darkHex;
        if (lightHex) parsed.light = lightHex;
        if (defaultHex) parsed.default = defaultHex;
        if (parsed.dark || parsed.light || parsed.default) {
          dank16[key] = parsed;
        }
      }
    }
  }

  return { mode, colors: { dark, light }, dank16 };
}

function parseHex(hex: string): RgbColor | null {
  const match = /^#([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!match) return null;
  const int = parseInt(match[1], 16);
  return {
    r: (int >> 16) & 255,
    g: (int >> 8) & 255,
    b: int & 255,
  };
}

function toHex({ r, g, b }: RgbColor): string {
  const part = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}

/** Mixes color `a` with color `b`; weight `t=0` returns `a`, `t=1` returns `b`. */
function mix(a: string, b: string, t: number): string {
  const ca = parseHex(a);
  const cb = parseHex(b);
  if (!ca || !cb) return a;
  const clamped = Math.max(0, Math.min(1, t));
  return toHex({
    r: ca.r + (cb.r - ca.r) * clamped,
    g: ca.g + (cb.g - ca.g) * clamped,
    b: ca.b + (cb.b - ca.b) * clamped,
  });
}

function alpha(color: string, opacity: number): string {
  const c = parseHex(color);
  if (!c) return color;
  const clamped = Math.max(0, Math.min(1, opacity));
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${Number(clamped.toFixed(3))})`;
}

function resolveDankColor(
  dank16: Record<string, DmsDankColor | string>,
  key: string,
  mode: ThemeMode
): string | null {
  const entry = dank16[key];
  if (!entry) return null;
  if (typeof entry === 'string') return entry;
  return entry[mode] ?? entry.default ?? entry.dark ?? entry.light ?? null;
}

function buildDmsTokens(
  c: Record<string, string>,
  mode: ThemeMode,
  dank16: Record<string, DmsDankColor | string>
): DmsTokens {
  const fallbackSurface = mode === 'dark' ? '#141414' : '#f5f5f5';
  const fallbackOnSurface = mode === 'dark' ? '#ededed' : '#1a1a1a';

  const surface = c.surface ?? fallbackSurface;
  const surfaceContainer = c.surface_container ?? fallbackSurface;
  const surfaceLow = c.surface_container_low ?? surfaceContainer;
  const surfaceHigh = c.surface_container_high ?? surfaceContainer;
  const surfaceHighest = c.surface_container_highest ?? surfaceHigh;
  const surfaceLowest = c.surface_container_lowest ?? (mode === 'dark' ? '#000000' : '#ffffff');
  const onSurface = c.on_surface ?? fallbackOnSurface;
  const onSurfaceVar = c.on_surface_variant ?? mix(onSurface, surfaceContainer, 0.35);
  const outline = c.outline ?? mix(onSurfaceVar, surfaceContainer, 0.25);
  const outlineVar = c.outline_variant ?? mix(outline, surfaceContainer, 0.35);
  const primary = c.primary ?? '#38bdf8';
  const onPrimary = c.on_primary ?? surfaceLowest;
  const primaryContainer = c.primary_container ?? mix(primary, surfaceContainer, 0.35);
  const onPrimaryContainer = c.on_primary_container ?? onSurface;
  const secondaryContainer = c.secondary_container ?? mix(primary, surfaceContainer, 0.45);
  const onSecondaryContainer = c.on_secondary_container ?? onSurface;
  const tertiary = c.tertiary ?? primary;
  const onTertiary = c.on_tertiary ?? onPrimary;
  const error = c.error ?? '#ff6e84';
  const onError = c.on_error ?? surfaceLowest;
  const errorContainer = c.error_container ?? mix(error, surfaceContainer, 0.72);
  const onErrorContainer = c.on_error_container ?? mix(error, onSurface, 0.25);
  const scrim = c.scrim ?? '#000000';

  const success = resolveDankColor(dank16, 'color2', mode) ?? primary;
  const warning = resolveDankColor(dank16, 'color3', mode) ?? tertiary;

  return {
    surface,
    surfaceLow,
    surfaceContainer,
    surfaceHigh,
    surfaceHighest,
    surfaceLowest,
    onSurface,
    onSurfaceVar,
    outline,
    outlineVar,
    primary,
    onPrimary,
    primaryContainer,
    onPrimaryContainer,
    secondaryContainer,
    onSecondaryContainer,
    tertiary,
    onTertiary,
    error,
    onError,
    errorContainer,
    onErrorContainer,
    scrim,
    success,
    warning,
    body: mix(onSurface, surfaceContainer, 0.14),
    outlineText: mix(onSurface, surfaceContainer, 0.26),
    muted: onSurfaceVar,
    subtle: mix(onSurfaceVar, surfaceContainer, 0.3),
    dim: mix(onSurfaceVar, surfaceContainer, 0.14),
    faint: mix(onSurfaceVar, surfaceContainer, 0.42),
  };
}

function buildCheckboxIcon(contrastColor: string): string {
  const encoded = encodeURIComponent(contrastColor);
  return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='${encoded}' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='20 6 9 17 4 12'%3E%3C/polyline%3E%3C/svg%3E")`;
}

function buildDmsCssVars(t: DmsTokens, mode: ThemeMode): Record<string, string> {
  return {
    '--bg-app': t.surfaceContainer,
    '--bg-canvas': t.surfaceLow,
    '--bg-elevated': t.surfaceHigh,
    '--bg-panel': t.surfaceHigh,
    '--bg-inset': t.surfaceLow,
    '--bg-icon-tile': alpha(t.onSurface, 0.06),
    '--bg-blockquote': alpha(t.primary, 0.12),
    '--bg-block-header': alpha(t.onSurface, 0.05),
    '--bg-card-header': alpha(t.onSurface, 0.05),
    '--bg-overlay': alpha(t.scrim, mode === 'dark' ? 0.72 : 0.42),
    '--bg-lightbox-overlay': alpha(t.surfaceLow, 0.95),
    '--bg-table-stripe': alpha(t.onSurface, 0.02),
    '--bg-error': alpha(t.error, 0.1),
    '--bg-checkbox': t.surfaceLowest,
    '--border-color': t.outlineVar,
    '--border-subtle': alpha(t.outlineVar, 0.65),
    '--border-strong': t.outlineVar,
    '--border-active': alpha(t.onSurface, 0.25),
    '--border-active-hover': alpha(t.onSurface, 0.4),
    '--border-input': t.outline,
    '--border-editor': t.primary,
    '--border-line': alpha(t.onSurface, 0.15),
    '--border-icon-tile': alpha(t.onSurface, 0.16),
    '--border-open-btn': alpha(t.onSurface, 0.22),
    '--border-open-btn-hover': alpha(t.onSurface, 0.45),
    '--border-version-pill': alpha(t.primary, 0.35),
    '--border-error': alpha(t.error, 0.3),
    '--hover-1': alpha(t.onSurface, 0.02),
    '--hover-2': alpha(t.onSurface, 0.04),
    '--hover-3': alpha(t.onSurface, 0.05),
    '--hover-4': alpha(t.onSurface, 0.07),
    '--hover-5': alpha(t.onSurface, 0.08),
    '--hover-6': alpha(t.onSurface, 0.1),
    '--hover-7': alpha(t.onSurface, 0.15),
    '--active-bg': alpha(t.onSurface, 0.12),
    '--active-hover-bg': alpha(t.onSurface, 0.18),
    '--text-active': t.onSurface,
    '--text-body': t.body,
    '--text-h3': t.onSurface,
    '--text-muted': t.muted,
    '--text-outline': t.outlineText,
    '--text-pill': t.primary,
    '--bg-pill': t.secondaryContainer,
    '--status-dot': t.outline,
    '--text-bright': t.onSurface,
    '--text-subtle': t.subtle,
    '--text-dim': t.dim,
    '--text-faint': t.faint,
    '--text-code': mix(t.onSurface, t.primary, 0.12),
    '--text-katex': t.onSurface,
    '--text-success': t.primary,
    '--text-warning': t.warning,
    '--text-error': t.error,
    '--text-error-message': t.onErrorContainer,
    '--accent-contrast': t.onPrimary,
    '--checkbox-check-icon': buildCheckboxIcon(t.onPrimary),
    '--search-match-bg': alpha(t.warning, 0.3),
    '--search-match-text': mix(t.onSurface, t.warning, 0.5),
    '--search-active-bg': t.warning,
    '--search-active-text': t.surfaceLowest,
    '--kbd-bg': t.surfaceHighest,
    '--kbd-border': t.outlineVar,
    '--kbd-text': t.onSurfaceVar,
    '--splash-progress-track': t.surfaceHighest,
    '--splash-shimmer': t.onSurface,
  };
}

function buildMermaidOverrides(t: DmsTokens, mode: ThemeMode): MermaidVariableOverrides {
  const rowEven = mix(t.surfaceLow, t.primary, mode === 'dark' ? 0.1 : 0.07);
  return {
    darkMode: mode === 'dark',
    background: t.surfaceLow,
    primaryColor: t.secondaryContainer,
    primaryTextColor: t.onSecondaryContainer,
    primaryBorderColor: t.primary,
    secondaryColor: t.surfaceHigh,
    secondaryTextColor: t.onSurface,
    secondaryBorderColor: t.outline,
    tertiaryColor: t.surfaceLow,
    tertiaryTextColor: t.onSurfaceVar,
    tertiaryBorderColor: t.outlineVar,
    mainBkg: t.secondaryContainer,
    nodeBorder: t.primary,
    nodeTextColor: t.onSecondaryContainer,
    lineColor: t.primary,
    defaultLinkColor: t.primary,
    arrowheadColor: t.primary,
    textColor: t.onSurface,
    titleColor: t.onSurface,
    edgeLabelBackground: t.surfaceLow,
    clusterBkg: t.surfaceHigh,
    clusterBorder: t.outlineVar,
    noteBkgColor: mix(t.surfaceLow, t.warning, mode === 'dark' ? 0.14 : 0.12),
    noteTextColor: t.onSurface,
    noteBorderColor: t.warning,
    errorBkgColor: mix(t.surfaceLow, t.error, 0.14),
    errorTextColor: t.onErrorContainer,
    actorBkg: t.secondaryContainer,
    actorBorder: t.primary,
    actorTextColor: t.onSecondaryContainer,
    actorLineColor: t.outline,
    signalColor: t.primary,
    signalTextColor: t.onSurface,
    labelBoxBkgColor: t.surfaceHigh,
    labelBoxBorderColor: t.primary,
    labelTextColor: t.onSurface,
    loopTextColor: t.onSurfaceVar,
    activationBkgColor: mix(t.secondaryContainer, t.primary, 0.28),
    activationBorderColor: t.primary,
    sequenceNumberColor: t.onPrimary,
    rowBkg: t.surfaceLow,
    rowAltBkg: rowEven,
    rowOdd: t.surfaceLow,
    rowEven,
    nestedBkg: t.surfaceLow,
    mutedBkg: t.surfaceHigh,
    mutedBorder: t.outlineVar,
    calloutBkg: t.secondaryContainer,
    calloutTextColor: t.onSecondaryContainer,
    calloutBorder: t.primary,
    badgeBkg: t.surfaceHigh,
    badgeTextColor: t.onSurface,
    linkLabelBkg: t.surfaceLow,
    embedBkg: t.surfaceLow,
    canvasBkg: t.surfaceLow,
    canvasLineColor: t.primary,
    canvasTextColor: t.onSurface,
    canvasItemBkg: t.secondaryContainer,
    canvasItemBkg3: t.surfaceLow,
    canvasNodeBkg: t.secondaryContainer,
    guideLineColor: t.primary,
    headingTextColor: t.onSurface,
    seriesTextColor: t.onSurfaceVar,
  };
}

function hashString(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function dmsCacheKey(mode: ThemeMode, colors: Record<string, string>, dank16: Record<string, DmsDankColor | string>): string {
  const stable = JSON.stringify({ mode, colors, dank16 });
  return `dms-${mode}-${hashString(stable)}`;
}

/** Builds the active app theme. Returns the original dark cyan default when no DMS palette exists. */
export function buildAppTheme(dms: ParsedDmsTheme | null): AppTheme {
  if (!dms) {
    return {
      source: 'default',
      mode: 'dark',
      highlightMode: 'dark',
      cssVars: {},
      mermaidCacheKey: 'default',
    };
  }

  const mode = dms.mode;
  const colors = dms.colors[mode];
  const tokens = buildDmsTokens(colors, mode, dms.dank16);
  return {
    source: 'dms',
    mode,
    highlightMode: mode,
    cssVars: buildDmsCssVars(tokens, mode),
    mermaidVariables: buildMermaidOverrides(tokens, mode),
    mermaidCacheKey: dmsCacheKey(mode, colors, dms.dank16),
  };
}

export function buildPdfPalette(dms: ParsedDmsTheme | null, mode: ThemeMode): PdfPalette {
  if (!dms) {
    const isDark = mode === 'dark';
    return {
      bg: isDark ? '#1A1A1A' : '#FFFFFF',
      text: isDark ? '#D4D4D4' : '#1F2937',
      heading: isDark ? '#EDEDED' : '#111827',
      hBorder: isDark ? '#2A2A2A' : '#E5E7EB',
      codeBg: isDark ? '#141414' : '#F8FAFC',
      codeBorder: isDark ? '#2A2A2A' : '#E2E8F0',
      codeColor: isDark ? '#EDEDED' : '#0F172A',
      linkColor: isDark ? '#38BDF8' : '#0284C7',
      blockquoteBg: isDark ? 'rgba(255, 255, 255, 0.02)' : '#F8FAFC',
      blockquoteBorder: isDark ? '#38BDF8' : '#0284C7',
      blockquoteColor: isDark ? '#A3A3A3' : '#475569',
      tableHeaderBg: isDark ? '#141414' : '#F8FAFC',
      tableBorder: isDark ? '#2A2A2A' : '#E2E8F0',
      katexColor: isDark ? '#EDEDED' : '#111827',
      checkboxBorder: isDark ? '#6B7280' : '#94A3B8',
      checkboxBg: isDark ? '#141414' : '#FFFFFF',
      checkboxCheckedBg: isDark ? '#38BDF8' : '#0284C7',
      checkboxCheckColor: '#FFFFFF',
      highlightMode: mode,
      mermaidTheme: mode,
      mermaidCacheKey: 'default',
    };
  }

  const colors = dms.colors[mode];
  const tokens = buildDmsTokens(colors, mode, dms.dank16);
  const bg = tokens.surfaceLow;
  const hBorder = mix(tokens.outlineVar, bg, 0.35);
  const codeBg = tokens.surfaceContainer;

  return {
    bg,
    text: tokens.body,
    heading: tokens.onSurface,
    hBorder,
    codeBg,
    codeBorder: hBorder,
    codeColor: tokens.onSurface,
    linkColor: tokens.primary,
    blockquoteBg: mix(bg, tokens.primary, 0.08),
    blockquoteBorder: tokens.primary,
    blockquoteColor: tokens.onSurfaceVar,
    tableHeaderBg: codeBg,
    tableBorder: hBorder,
    katexColor: tokens.onSurface,
    checkboxBorder: tokens.outline,
    checkboxBg: tokens.surfaceLowest,
    checkboxCheckedBg: tokens.primary,
    checkboxCheckColor: tokens.onPrimary,
    highlightMode: mode,
    mermaidTheme: mode,
    mermaidOverrides: buildMermaidOverrides(tokens, mode),
    mermaidCacheKey: dmsCacheKey(mode, colors, dms.dank16),
  };
}

export function getHighlightCss(mode: ThemeMode): string {
  return mode === 'light' ? githubLightCss : githubDarkCss;
}

function applyHighlightTheme(mode: ThemeMode): void {
  let styleEl = document.getElementById('hljs-theme') as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'hljs-theme';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = getHighlightCss(mode);
}

/** Applies CSS variables and highlight.js theme to the document. */
export function applyThemeToDocument(theme: AppTheme): void {
  const root = document.documentElement;
  for (const name of THEME_CSS_VAR_NAMES) {
    root.style.removeProperty(name);
  }
  if (theme.source === 'dms') {
    for (const [name, value] of Object.entries(theme.cssVars)) {
      root.style.setProperty(name, value);
    }
  }
  root.dataset.theme = theme.mode;
  root.style.colorScheme = theme.mode;
  applyHighlightTheme(theme.highlightMode);
}
