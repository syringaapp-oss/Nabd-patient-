import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { providerApi, getProviderToken, setProviderToken, getProviderAccount, setProviderAccount } from '@/src/api/provider';

type ProviderStatus = 'email_unverified' | 'email_verified' | 'onboarding' | 'pending_admin_approval' | 'under_review' | 'needs_changes' | 'approved' | 'suspended' | 'rejected';

type ProviderState = {
  booting: boolean;
  account: any | null;
  profile: any | null;
  required_documents: string[];
  // Phase 1A pending data (kept in memory until verifyEmail, then persisted by backend account.provider_type)
  pending: { provider_type?: string; email?: string };
  setPending: (p: Partial<ProviderState['pending']>) => void;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
  onLoggedIn: (token: string, account: any) => Promise<void>;
};

const Ctx = createContext<ProviderState | undefined>(undefined);

export function ProviderAppProvider({ children }: { children: React.ReactNode }) {
  const [booting, setBooting] = useState(true);
  const [account, setAccount] = useState<any | null>(null);
  const [profile, setProfile] = useState<any | null>(null);
  const [required_documents, setReq] = useState<string[]>([]);
  const [pending, setPendingState] = useState<{ provider_type?: string; email?: string }>({});

  const refresh = useCallback(async () => {
    try {
      const token = await getProviderToken();
      if (!token) { setAccount(null); setProfile(null); setReq([]); return; }
      const me = await providerApi.auth.me();
      setAccount(me?.account || null);
      setProfile(me?.profile || null);
      setReq(me?.required_documents || []);
      await setProviderAccount(me?.account || null);
    } catch (e: any) {
      if (e?.status === 401) { await setProviderToken(null); await setProviderAccount(null); setAccount(null); setProfile(null); }
    }
  }, []);

  const logout = useCallback(async () => {
    await setProviderToken(null);
    await setProviderAccount(null);
    setAccount(null); setProfile(null); setReq([]);
  }, []);

  const onLoggedIn = useCallback(async (token: string, acc: any) => {
    await setProviderToken(token);
    await setProviderAccount(acc);
    setAccount(acc);
    await refresh();
  }, [refresh]);

  const setPending = useCallback((p: Partial<{ provider_type?: string; email?: string }>) => setPendingState((cur) => ({ ...cur, ...p })), []);

  useEffect(() => { (async () => {
    const cached = await getProviderAccount();
    if (cached) setAccount(cached);
    await refresh();
    setBooting(false);
  })(); }, [refresh]);

  const value = useMemo<ProviderState>(() => ({ booting, account, profile, required_documents, pending, setPending, refresh, logout, onLoggedIn }), [booting, account, profile, required_documents, pending, setPending, refresh, logout, onLoggedIn]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useProvider() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useProvider must be used inside ProviderAppProvider');
  return v;
}

export function statusLabelAr(s?: ProviderStatus | string): { label: string; color: 'warn' | 'info' | 'success' | 'danger' | 'muted' } {
  switch (s) {
    case 'email_unverified': return { label: 'بانتظار تأكيد البريد', color: 'warn' };
    case 'email_verified': return { label: 'تم تأكيد البريد', color: 'info' };
    case 'onboarding': return { label: 'جارٍ إكمال البيانات', color: 'info' };
    case 'pending_admin_approval': return { label: 'بانتظار موافقة الإدارة', color: 'warn' };
    case 'under_review': return { label: 'قيد المراجعة', color: 'warn' };
    case 'needs_changes': return { label: 'يتطلب تعديلات', color: 'danger' };
    case 'approved': return { label: 'معتمد ونشط', color: 'success' };
    case 'suspended': return { label: 'موقوف', color: 'danger' };
    case 'rejected': return { label: 'مرفوض', color: 'danger' };
    default: return { label: s || '-', color: 'muted' };
  }
}
