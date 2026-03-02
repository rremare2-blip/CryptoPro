import { createContext, useContext } from 'react';

export interface ThemeContextType {
  isDark: boolean;
  toggleTheme: () => void;
}

export const ThemeContext = createContext<ThemeContextType>({
  isDark: true,
  toggleTheme: () => {},
});

export const useTheme = () => useContext(ThemeContext);

// ─── Color palette ────────────────────────────────────────────────────────────
// Original tokens are unchanged. Extended tokens are derived from the same
// palette so native and web always render identical colors.

const darkColors = {
  // ── Original tokens (do not change) ──────────────────────────────────────
  bg:            '#0f172a',
  bgSecondary:   '#1e293b',
  bgTertiary:    '#0f172a',
  border:        '#334155',
  text:          '#f1f5f9',
  textSecondary: '#94a3b8',
  textTertiary:  '#64748b',
  accent:        '#14b8a6',
  cellText:      '#4ade80',
  modalBg:       '#1e293b',
  uploadHover:   'rgba(20, 184, 166, 0.05)',

  // ── Extended tokens (derived from the palette above) ─────────────────────
  bgDeep:        '#090e1a',          // deeper than bg — table headers, deepest recesses
  bgElevated:    '#334155',          // = border; elevated surfaces, select-all buttons
  bgCode:        '#0f172a',          // = bgTertiary; code cells, checkbox rows
  accentAlt:     '#14b8a6',          // = accent; back-button / title icons
  accentOnBg:    '#0f172a',          // text printed ON an accent-colored surface (= bg)
  accentSubtle:  'rgba(20, 184, 166, 0.10)', // selected row / checkbox tint
  accentGlow:    'rgba(20, 184, 166, 0.05)', // = uploadHover; drag-over wash
  borderStrong:  '#475569',          // focused / hover borders
  textDisabled:  '#334155',          // = border; empty-state icons, disabled elements
  shadow:        'rgba(0, 0, 0, 0.40)',
  shadowStrong:  'rgba(0, 0, 0, 0.65)',
  exempt:        '#fbbf24',          // SKIP badge background
  exemptText:    '#78350f',          // SKIP badge text
};

const lightColors = {
  // ── Original tokens (do not change) ──────────────────────────────────────
  bg:            '#f8fafc',
  bgSecondary:   '#ffffff',
  bgTertiary:    '#f1f5f9',
  border:        '#e2e8f0',
  text:          '#0f172a',
  textSecondary: '#475569',
  textTertiary:  '#64748b',
  accent:        '#0d9488',
  cellText:      '#059669',
  modalBg:       '#ffffff',
  uploadHover:   'rgba(13, 148, 136, 0.05)',

  // ── Extended tokens ───────────────────────────────────────────────────────
  bgDeep:        '#f1f5f9',          // = bgTertiary; deepest surface in light mode
  bgElevated:    '#e2e8f0',          // = border; elevated surfaces
  bgCode:        '#f1f5f9',          // = bgTertiary; code cells, monospace areas
  accentAlt:     '#0d9488',          // = accent
  accentOnBg:    '#ffffff',          // text on accent surface
  accentSubtle:  'rgba(13, 148, 136, 0.08)',
  accentGlow:    'rgba(13, 148, 136, 0.05)',  // = uploadHover
  borderStrong:  '#cbd5e1',
  textDisabled:  '#cbd5e1',          // empty-state icons, disabled elements
  shadow:        'rgba(0, 0, 0, 0.08)',
  shadowStrong:  'rgba(0, 0, 0, 0.18)',
  exempt:        '#fbbf24',
  exemptText:    '#78350f',
};

export type ColorTokens = typeof darkColors;

export const getColors = (isDark: boolean): ColorTokens =>
  isDark ? darkColors : lightColors;