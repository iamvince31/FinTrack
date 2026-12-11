// ─── FinTrack Design Tokens ───────────────────────────────────────────────────
export const COLORS = {
  // ── Brand ──────────────────────────────────────────────────────────────────
  primary:        '#10B981',   // Emerald green  — income, success, primary action
  primaryDark:    '#059669',   // Darker emerald
  primaryLight:   '#A7F3D0',   // Emerald tint   — switch track on
  primaryFaint:   '#D1FAE5',   // Emerald wash   — active row bg, hero subtitle

  // ── Accent (Goals / purple) ────────────────────────────────────────────────
  accent:         '#7C3AED',   // Violet         — goals screen
  accentDark:     '#6D28D9',   // Darker violet
  accentLight:    '#EDE9FE',   // Violet tint    — active emoji btn bg

  // ── Danger / Expenses ──────────────────────────────────────────────────────
  danger:         '#EF4444',   // Red            — expenses, over-budget
  dangerDark:     '#DC2626',   // Darker red
  dangerLight:    '#FCA5A5',   // Red tint       — switch track on (expenses)
  dangerFaint:    '#FEE2E2',   // Red wash       — over-budget bg

  // ── Warning ────────────────────────────────────────────────────────────────
  warning:        '#F59E0B',   // Amber          — 80 % budget bar fill
  warningDark:    '#D97706',   // Darker amber   — warning icon / text
  warningLight:   '#FDE68A',   // Amber tint     — warning insight border
  warningFaint:   '#FFFBEB',   // Amber wash     — warning row bg
  warningMedFaint:'#FEF3C7',   // Amber medium   — medium priority badge bg

  // ── Info / Analytics ───────────────────────────────────────────────────────
  info:           '#3B82F6',   // Blue           — analytics, info badges
  infoDark:       '#2563EB',   // Darker blue
  infoLight:      '#93C5FD',   // Blue tint      — info insight border
  infoFaint:      '#DBEAFE',   // Blue wash      — low priority badge bg

  // ── Neutrals ───────────────────────────────────────────────────────────────
  secondary:      '#1F2937',   // Dark slate     — headings, labels
  secondaryLight: '#374151',   // Lighter slate  — sub-headings
  background:     '#F9FAFB',   // Off-white      — screen bg
  card:           '#FFFFFF',   // Pure white     — card bg
  inputBg:        '#F3F4F6',   // Light gray     — input / chip bg
  border:         '#E5E7EB',   // Gray           — borders, dividers
  progressBg:     '#E5E7EB',   // Gray           — progress bar track

  // ── Text ───────────────────────────────────────────────────────────────────
  textPrimary:    '#1F2937',
  textSecondary:  '#6B7280',
  textMuted:      '#9CA3AF',
  white:          '#FFFFFF',

  // ── Tab bar ────────────────────────────────────────────────────────────────
  tabActive:      '#10B981',
  tabInactive:    '#6B7280',
  tabBarBg:       'rgba(31, 41, 55, 0.95)',
};

// ─── Gradients ────────────────────────────────────────────────────────────────
export const GRADIENTS = {
  expenses:     ['#10B981', '#059669'],
  budget:       ['#10B981', '#059669'],
  analytics:    ['#10B981', '#059669'],
  income:       ['#10B981', '#059669'],
  goals:        ['#10B981', '#059669'],
  transactions: ['#10B981', '#059669'],
  settings:     ['#10B981', '#059669'],
  home: {
    positive:   ['#10B981', '#059669'],
    negative:   ['#EF4444', '#DC2626'],
  },
};

// ─── Currency ─────────────────────────────────────────────────────────────────
export const CURRENCY_SYMBOL = '₱';

export const formatCurrency = (amount, decimals = 2) => {
  const num = Number(amount);
  const safe = Number.isFinite(num) ? num : 0;
  return `${CURRENCY_SYMBOL}${safe.toFixed(decimals)}`;
};
