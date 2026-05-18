/**
 * NABD Theme System — Light Mode by Default + Dark toggle.
 * Inspired by Apple Health / MyChart — calm, medical, premium.
 */
export type ColorMode = 'light' | 'dark';

const LIGHT = {
  mode: 'light' as ColorMode,
  // Backdrop
  bg: '#F7FAFC',
  bgSoft: '#EDF2F7',
  bgGradient: ['#FFFFFF', '#F0F9FF', '#ECFEFF'] as const,
  // Surfaces
  surface: '#FFFFFF',
  surfaceAlt: '#F9FAFB',
  surfaceStrong: '#FFFFFF',
  border: '#E5E7EB',
  borderSoft: '#F3F4F6',
  // Text
  text: '#0F172A',
  textMuted: '#64748B',
  textSubtle: '#94A3B8',
  // Brand
  primary: '#0EA5E9',     // sky blue
  primaryDark: '#0369A1',
  primarySoft: '#E0F2FE',
  accent: '#10B981',      // mint
  accentDark: '#059669',
  accentSoft: '#D1FAE5',
  danger: '#EF4444',
  dangerSoft: '#FEE2E2',
  warning: '#F59E0B',
  warningSoft: '#FEF3C7',
  success: '#22C55E',
  successSoft: '#DCFCE7',
  pink: '#EC4899',
  purple: '#8B5CF6',
  // Shadow
  shadow: 'rgba(15,23,42,0.08)',
  shadowStrong: 'rgba(15,23,42,0.16)',
  glassTint: 'rgba(255,255,255,0.72)',
  // Common
  s: 8, m: 16, l: 24, xl: 32, xxl: 48,
  r: 14, rL: 20, rXL: 28, rPill: 999,
};

const DARK: typeof LIGHT = {
  ...LIGHT,
  mode: 'dark',
  bg: '#0A0F1E',
  bgSoft: '#0F172A',
  bgGradient: ['#0A0F1E', '#0F172A', '#1B0E2D'] as any,
  surface: '#111827',
  surfaceAlt: '#1F2937',
  surfaceStrong: '#1F2937',
  border: 'rgba(255,255,255,0.10)',
  borderSoft: 'rgba(255,255,255,0.06)',
  text: '#F8FAFC',
  textMuted: '#94A3B8',
  textSubtle: '#64748B',
  primary: '#22D3EE',
  primaryDark: '#0891B2',
  primarySoft: 'rgba(34,211,238,0.15)',
  accent: '#34D399',
  accentDark: '#10B981',
  accentSoft: 'rgba(52,211,153,0.15)',
  dangerSoft: 'rgba(248,113,113,0.15)',
  warningSoft: 'rgba(251,191,36,0.15)',
  successSoft: 'rgba(52,211,153,0.15)',
  shadow: 'rgba(0,0,0,0.4)',
  shadowStrong: 'rgba(0,0,0,0.6)',
  glassTint: 'rgba(15,23,42,0.55)',
};

let activeMode: ColorMode = 'light';
type Listener = () => void;
const listeners = new Set<Listener>();

export function getTheme() {
  return activeMode === 'dark' ? DARK : LIGHT;
}
export function setMode(m: ColorMode) {
  activeMode = m;
  listeners.forEach((l) => l());
}
export function toggleMode() {
  setMode(activeMode === 'light' ? 'dark' : 'light');
}
export function getMode(): ColorMode {
  return activeMode;
}
export function subscribeTheme(l: Listener) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

// React hook
import { useEffect, useState } from 'react';
export function useTheme() {
  const [, setN] = useState(0);
  useEffect(() => subscribeTheme(() => setN((n) => n + 1)), []);
  return { theme: getTheme(), mode: getMode(), setMode, toggleMode };
}

// REACTIVE THEME — `Theme` is now a Proxy that dynamically reads from the current
// theme on every property access. This means ALL screens that read `Theme.x` will
// automatically reflect the current mode at render time, without needing to use the
// `useTheme()` hook. The root `_layout` subscribes via `useTheme()` so any mode
// change triggers a re-render cascade through the entire tree.
export const Theme: typeof LIGHT = new Proxy({} as any, {
  get(_t, prop: string) {
    const active = getTheme() as any;
    return active[prop];
  },
  has(_t, prop: string) {
    return prop in (getTheme() as any);
  },
  ownKeys() {
    return Reflect.ownKeys(getTheme() as any);
  },
  getOwnPropertyDescriptor(_t, prop: string) {
    return Reflect.getOwnPropertyDescriptor(getTheme() as any, prop);
  },
});

export const STATE_COLOR: Record<string, string> = {
  CREATED: '#0EA5E9',
  VALIDATED: '#0EA5E9',
  DISPATCHING: '#8B5CF6',
  PHARMACY_RECEIVED: '#8B5CF6',
  ACCEPTED: '#10B981',
  PREPARING: '#8B5CF6',
  READY_FOR_DISPATCH: '#F59E0B',
  ASSIGNED_TO_DELIVERY: '#F59E0B',
  OUT_FOR_DELIVERY: '#0EA5E9',
  DELIVERED: '#22C55E',
  CANCELLED: '#EF4444',
  REJECTED: '#EF4444',
  ESCALATED_TO_ADMIN: '#F59E0B',
  PARTIALLY_FULFILLED: '#8B5CF6',
  SPLIT_FULFILLED: '#8B5CF6',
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
