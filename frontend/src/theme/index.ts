export const Theme = {
  // Brand palette — modern medical Glassmorphism
  bg: '#0A0F1E',
  bgGradient: ['#0A0F1E', '#0F172A', '#1B0E2D'] as const,
  surface: 'rgba(255,255,255,0.06)',
  surfaceStrong: 'rgba(255,255,255,0.10)',
  border: 'rgba(255,255,255,0.12)',
  text: '#F8FAFC',
  textMuted: '#94A3B8',
  textSubtle: '#64748B',
  primary: '#22D3EE',     // cyan
  primaryDark: '#0891B2',
  accent: '#AAF0D1',      // mint
  accentDark: '#10B981',
  danger: '#F87171',
  warning: '#FBBF24',
  success: '#34D399',
  pink: '#F472B6',
  purple: '#A78BFA',
  rose: '#FB7185',
  // Common spacing (8pt grid)
  s: 8, m: 16, l: 24, xl: 32, xxl: 48,
  // Radius
  r: 14, rL: 20, rXL: 28, rPill: 999,
};

export const STATE_COLOR: Record<string, string> = {
  CREATED: '#22D3EE',
  VALIDATED: '#22D3EE',
  PHARMACY_RECEIVED: '#A78BFA',
  ACCEPTED: '#34D399',
  PREPARING: '#A78BFA',
  READY_FOR_DISPATCH: '#FBBF24',
  ASSIGNED_TO_DELIVERY: '#FBBF24',
  OUT_FOR_DELIVERY: '#22D3EE',
  DELIVERED: '#34D399',
  CANCELLED: '#F87171',
  REJECTED: '#F87171',
  ESCALATED_TO_ADMIN: '#FBBF24',
  PARTIALLY_FULFILLED: '#A78BFA',
};

export const ORDER_FLOW: string[] = [
  'CREATED',
  'PHARMACY_RECEIVED',
  'ACCEPTED',
  'PREPARING',
  'READY_FOR_DISPATCH',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];
