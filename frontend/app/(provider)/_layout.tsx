import { Stack, useRouter, useSegments } from 'expo-router';
import React, { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { ProviderAppProvider, useProvider } from '@/src/contexts/ProviderContext';
import { Theme } from '@/src/theme';
import { ScreenGradient } from '@/src/components/ScreenGradient';

function RouteGuard({ children }: { children: React.ReactNode }) {
  const { booting, account } = useProvider();
  const router = useRouter();
  const segs = useSegments() as string[];
  useEffect(() => {
    if (booting) return;
    const inProviderGroup = segs.includes('(provider)');
    if (!inProviderGroup) return;
    const path = segs.slice(segs.indexOf('(provider)') + 1).join('/');
    const isAuthRoute = path.startsWith('auth') || path === 'index' || path === '';
    if (!account && !isAuthRoute) {
      router.replace('/(provider)/portal/select-type' as any);
      return;
    }
    if (account) {
      // Status-aware routing
      const s = account.status as string;
      if (s === 'email_unverified' && path !== 'auth/verify-otp' && path !== 'auth/select-type' && path !== 'auth/register') {
        router.replace('/(provider)/portal/verify-otp' as any); return;
      }
      if ((s === 'email_verified' || s === 'onboarding' || s === 'needs_changes') && path === '') {
        router.replace('/(provider)/onboarding/kyc' as any); return;
      }
      // APPROVED → route to operational tabs (Phase 1B)
      if (s === 'approved') {
        if (path === '' || path === 'pending' || path.startsWith('onboarding') || path.startsWith('auth')) {
          router.replace('/(provider)/(tabs)/dashboard' as any);
          return;
        }
      } else if ((s === 'pending_admin_approval' || s === 'under_review' || s === 'rejected' || s === 'suspended') && !path.startsWith('pending')) {
        if (!path.startsWith('onboarding') || path === 'onboarding/review') router.replace('/(provider)/pending' as any);
      }
    }
  }, [booting, account, segs]);
  if (booting) return (
    <ScreenGradient><View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><ActivityIndicator color={Theme.primary} size="large" /></View></ScreenGradient>
  );
  return <>{children}</>;
}

export default function ProviderLayout() {
  return (
    <ProviderAppProvider>
      <RouteGuard>
        <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
      </RouteGuard>
    </ProviderAppProvider>
  );
}
